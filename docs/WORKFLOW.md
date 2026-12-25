# QuizCraft workflow

1. The seeded admin logs in.
2. The admin creates a quiz with one or more questions and sets one time limit for every question. The admin can later edit the quiz and add, change, or remove questions.
3. The admin selects automatic or host-controlled advancement and creates a session. Backend allocates a six-digit PIN and starts the room in WAITING state.
4. Students submit the PIN and display name and choose one of 24 avatars. They wait for the admin's approval.
5. The admin accepts or declines each request. Accepted students and guests see the live list of accepted players. The admin starts the quiz after handling pending requests. Declined students can submit another request.
6. Server emits the current question without its correct answer.
7. Students submit one answer. Server checks session state, question index, answer range, deadline and duplicate submission. Correctness and points remain hidden until the timer ends.
8. When time ends, an anonymous bar graph shows how many students chose each option and marks the correct answer. Bar heights represent each option's percentage of submitted answers; students who did not answer are excluded. Each player sees whether their own answer was correct, plus points earned. A separate scoreboard shows all players' accumulated totals and points earned for that question.
9. In automatic mode, the next question starts after five seconds, including the final results period. In host-controlled mode, results remain visible until the admin clicks Next question, or Finish quiz after the last question.
10. The final leaderboard celebrates the winner and shows a podium for up to the top three, followed by the remaining players; each player sees their own rank. The leaderboard is saved in Results.

## Question types
- Text only: question text, no image URL.
- Image only: short prompt plus image URL.
- Text + image: both are populated.
- Four answer options are mandatory.
