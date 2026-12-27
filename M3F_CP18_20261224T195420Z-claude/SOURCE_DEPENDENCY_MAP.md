# Measured values

| Role | Fill | Text on it | Accent as text | Lowest accent text |
|---|---|---|---|---|
| Kitchen | #604731 | white, 8.60 | #604731 | 6.97 |
| Cashier | #244238 | white, 10.99 | #244238 | 8.78 |
| Waiter | #52765c | white, 5.12 | #3d5944 | 5.74 on its tint #d9e1ca |
| Owner | #efdfd2 with edge #95877b | #292521, 11.70 | #292521 | 11.70 |
| Manager | #7a2e2e | white, 9.30 | #7a2e2e | 7.45 |

The edge of the owner's button is 3.48 to 1 on white and 3.21 on ivory.

| File | Change |
|---|---|
| `tokens.css` | Role blocks, three new names for fill, text and edge, seven missing names, ivory for staff pages |
| `Button.tsx` | Text and edge from names; the same as before without a role |
| `WorkspaceShellFrame.tsx` | Marks the role of the person, not of the page |
| Six screens | Accent as text or line uses the text name |
| `WaiterFloorPanel.tsx` | The words |
