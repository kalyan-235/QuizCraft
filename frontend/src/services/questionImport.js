import Papa from "papaparse";
import readExcelFile from "read-excel-file/browser";

const required = ["question", "option a", "option b", "option c", "option d", "correct answer"];
const allowed = [...required, "image url", "points"];
const text = value => value == null ? "" : String(value).trim();
const headerName = value => text(value).toLowerCase().replace(/\s+/g, " ");

export function parseQuestionRows(rows, source) {
  if (!rows.length) throw new Error(`${source}: spreadsheet is empty.`);
  const headers = rows[0].map(headerName);
  if (new Set(headers.filter(Boolean)).size !== headers.filter(Boolean).length) throw new Error(`${source}: duplicate column names.`);
  const missing = required.filter(name => !headers.includes(name));
  if (missing.length) throw new Error(`${source}: missing columns: ${missing.join(", ")}.`);
  const unknown = headers.filter(name => name && !allowed.includes(name));
  if (unknown.length) throw new Error(`${source}: unsupported columns: ${unknown.join(", ")}.`);
  const value = (row, name) => text(row[headers.indexOf(name)]);
  const questions = [];
  rows.slice(1).forEach((row, index) => {
    if (!row.some(cell => text(cell))) return;
    const location = `${source}, row ${index + 2}`;
    if (row.some((cell, column) => text(cell) && !headers[column])) throw new Error(`${location}: data found in an unnamed column.`);
    const question = value(row, "question");
    const options = ["option a", "option b", "option c", "option d"].map(name => value(row, name));
    const answer = value(row, "correct answer").toUpperCase();
    const pointsValue = value(row, "points");
    const points = pointsValue ? Number(pointsValue) : 1000;
    if (!question || question.length > 1000) throw new Error(`${location}: provide question text (up to 1000 characters).`);
    const missingOptions = options.flatMap((option, i) => option ? [] : [`Option ${String.fromCharCode(65 + i)}`]);
    if (missingOptions.length) throw new Error(`${location}: missing ${missingOptions.join(", ")}. In Excel, enter values starting with = as text, for example '==.`);
    if (!/^[A-D]$/.test(answer)) throw new Error(`${location}: Correct Answer must be A, B, C or D.`);
    if (!Number.isFinite(points) || points < 100 || points > 5000) throw new Error(`${location}: Points must be between 100 and 5000.`);
    questions.push({ text: question, options, correctIndex: answer.charCodeAt(0) - 65, imageUrl: value(row, "image url"), points });
  });
  return questions;
}

export async function importQuestionFiles(files) {
  const questions = [];
  for (const file of files) {
    const name = file.webkitRelativePath || file.name;
    if (!/\.(csv|xlsx)$/i.test(file.name)) throw new Error(`${name}: only .xlsx and .csv files are supported.`);
    if (file.size > 5 * 1024 * 1024) throw new Error(`${name}: file exceeds the 5 MB limit.`);
    let sheets;
    try {
      if (/\.csv$/i.test(file.name)) {
        const parsed = Papa.parse(await file.text(), { skipEmptyLines: false });
        if (parsed.errors.length) throw new Error(`CSV row ${parsed.errors[0].row + 1}: ${parsed.errors[0].message}`);
        sheets = [{ sheet: "", data: parsed.data }];
      } else {
        sheets = await readExcelFile(file);
      }
    } catch (error) {
      throw new Error(`${name}: could not read spreadsheet: ${error.message}`);
    }
    for (const sheet of sheets) questions.push(...parseQuestionRows(sheet.data, sheet.sheet ? `${name} (${sheet.sheet})` : name));
  }
  if (!questions.length) throw new Error("No question rows were found.");
  return questions;
}
