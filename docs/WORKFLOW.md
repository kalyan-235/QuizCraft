# QuizCraft workflow

1. Teacher registers and logs in.
2. Teacher creates a quiz with one or more questions. A question may contain text, an image URL, or both.
3. Teacher creates a session. Backend allocates a six-digit PIN and starts the room in WAITING state.
4. Students submit the PIN and display name. They wait for the teacher's approval.
5. The teacher accepts or declines each request. Accepted students and guests see the live list of accepted players. The teacher starts the quiz after handling pending requests. Declined students can submit another request.
6. Server emits the current question without its correct answer.
7. Students submit one answer. Server checks session state, question index, answer range, deadline and duplicate submission. Correctness and points remain hidden until the timer ends.
8. When time ends, the server reveals each player's result and updates the leaderboard.
9. The teacher can advance manually after the timer ends or enable automatic advancement. With auto-next enabled, the previous results remain visible alongside the next question.
10. The final leaderboard shows the top three followed by the remaining players; each player sees their own rank. The leaderboard is saved in Results.

## Question types
- Text only: question text, no image URL.
- Image only: short prompt plus image URL.
- Text + image: both are populated.
- Four answer options are mandatory.
