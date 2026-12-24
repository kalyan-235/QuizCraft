import mongoose from "mongoose";

const studentGroupSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  adminId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  memberIds: { type: [mongoose.Schema.Types.ObjectId], ref: "User", default: [] }
}, { timestamps: true });

export default mongoose.model("StudentGroup", studentGroupSchema);
