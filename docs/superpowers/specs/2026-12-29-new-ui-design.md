# New HomeTally UI: approved design

Approved by Rajiv on 29 December 2026.

**Source of truth for looks:** [mix-desktop.html](../../design/mix-desktop.html) and [mix-phone.html](../../design/mix-phone.html). Open them in a browser; they are clickable. Copy exact sizes, spacing and the pie's drawing code from them. Where this document and a mock-up differ, this document wins.

## Why

The current screens are plain and hard to read at a glance. A family should see what came in, what went out and what stayed, and then be able to check every line behind it.

**Idea:** each month is a page in the family passbook. A sentence and a pie tell the story of the month, and a ruled statement with a running balance proves it.

## Decided by Rajiv

- A mix of direction 4 (Month story) and direction 1 (Passbook).
- Light and dark mode.
- The whole site is monochrome. The pie and every other chart are colourful.
- The user can pick a UI colour inside the app. Black and white is the default.
- The overview chart is a 3D pie that can be turned, tilted and clicked.

## Approaches considered

Five directions were drawn: Passbook, Night desk, Household, Month story, Counter. Rajiv chose the mix. A money-flow graph was tried first in the mix and replaced by the pie, because Rajiv preferred it and the graph needed a sideways scrollbar in smaller windows.

## Screens

**Header:** HomeTally, family name, navigation in this order: Overview, Transactions, Accounts, Fixed deposits, Members, Reports. Then Appearance and Add entry.

**Month tabs:** six months, ending with the current one.

**Overview:** sentence, pie with its list, "Where the ₹X sits" with accounts and deposits, then the last six rows of the family statement.

**Account page:** account list on the left, sentence, full statement for the month.

**Phone:** the same order in one column. The statement becomes two-line rows with the balance under the amount. Navigation moves to the bottom.

### Sentences

The part in **bold** is underlined and takes the UI colour.

| Case | Text |
| --- | --- |
| Money left over | In December ₹1,42,000 came in, ₹84,500 went out, and the family **kept ₹57,500**. |
| Spent more than came in | In December ₹40,000 came in and ₹52,000 went out, **₹12,000 more than came in**. |
| Exactly even | In December ₹40,000 came in and **all of it went out**. |
| Nothing recorded | Nothing is recorded for December yet. |
| Only transfers or opening balances | No money came in or went out in December yet. |
| Account, current month | Salary account now holds **₹1,86,400**, up ₹39,660 since 1 December. |
| Account, past month | Salary account held **₹1,46,740** at the end of November, down ₹2,000 over the month. |
| Account, no change | Replace "up ₹X" with "unchanged". |

### Pie

- Slices are Kept plus the spending categories, together the month's income. When nothing is left over, or more went out than came in, there is no Kept slice and the whole pie is the spending.
- Drag sideways to turn, drag up or down to tilt between 35 and 65 degrees. Hover lifts a slice by 11. A click, or picking its row in the list, turns it to the front and lifts it by 26.
- Under the pie: the slice name, its amount and its entries. With more than four entries it shows the four largest and "and 26 more"; the Transactions page has them all.
- The list beside the pie always shows name, share to one decimal place, and amount.
- With reduced motion switched on, changes happen at once.
- On touch screens a vertical swipe scrolls the page.
- With no entries there is no pie.

### Statement

Columns: Date, Particulars, Member (family) or Category (account), Out, In, Balance. The first row is the balance brought forward and the last is the month's totals. In the family statement a transfer reads "moved ₹10,000" and leaves the balance unchanged.

## Colours

Greys, always pure grey:

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--page` | `#F0F0F0` | `#0E0E0E` | behind the sheet |
| `--sheet` | `#FFFFFF` | `#1A1A1A` | the page of the passbook, menus |
| `--ink` | `#161616` | `#EDEDED` | main text |
| `--sec` | `#575757` | `#A6A6A6` | secondary text |
| `--line` | `#D2D2D2` | `#363636` | rules and borders |
| `--head` | `#F7F7F7` | `#212121` | table head and foot, hover |
| `--sel` | `#EBEBEB` | `#2B2B2B` | selected row |
| `--tab` | `#E3E3E3` | `#141414` | other month tabs |
| `--on` | `#FFFFFF` | `#141414` | text on the main button |

UI colour, light then dark: green `#0B6B4F` `#5CC79E`, teal `#0B6470` `#62C5D2`, blue `#1D4FC4` `#93B4FF`, plum `#7A2E78` `#E0A0DC`, red `#B3261E` `#FF9A8F`, orange `#A0450A` `#F2A25C`. Used only for the main button, the bold part of the sentence, and money coming in. It never changes a chart.

Chart colours, in this fixed order. The order is what keeps neighbours apart for colour-blind people:

| Slot | Light | Dark | Label on it, light then dark |
| --- | --- | --- | --- |
| 0 Kept | `#008a17` | `#0aac23` | `#FFFFFF` `#111111` |
| 1 | `#6a4ce2` | `#9887ef` | `#FFFFFF` `#111111` |
| 2 | `#ec4647` | `#eb6263` | `#111111` `#111111` |
| 3 | `#257de0` | `#338ced` | `#111111` `#111111` |
| 4 | `#f47230` | `#e76624` | none |
| 5 | `#00b894` | `#00a888` | none |
| 6 | `#f2a600` | `#d28e05` | none |
| 7 | `#ee7fac` | `#e24d8b` | none |

The side of a slice is its colour at 72% mixed with black.

## Type and amounts

- IBM Plex Sans 400, 500 and 600 for everything; Literata 400 for the sentence only. Both ship with the app, so nothing is fetched from the internet.
- Amounts use Indian grouping and equal-width digits. Paise show only when they are not zero: ₹1,42,000 and ₹1,250.50. A minus sign is `−`.

## Filled in by Claude, open to correction

The mock-ups did not show these:

- **Switching family:** the family name beside the logo goes back to the list of families.
- **Phone navigation:** Overview, Entries, Accounts, Reports and More. More holds Fixed deposits, Members and Families.
- **Older months:** an Earlier button before the first tab moves back six months, and a Later button returns. January always shows its year, as in "Jan 27", and so does any month of another year, as in "Jul 25". Sentences name another year too, as in "In December 2025".
- **Which colour a category gets:** categories are ranked by everything the family has ever spent on them. The top seven get slots 1 to 7. With more than seven, the first six keep their own slot and the rest become "Other" in slot 7.
- **Slices are drawn in slot order,** not by size, so the checked colour order holds.
- **Spelling:** "Groceries" and " groceries" count as one category.
- **First visit:** the mode follows the device until the user chooses. The choice is remembered in that browser.
- **Past months:** "Where the ₹X sits" always shows today's balances, so it reads "sits today".
- **Reports:** the income and spending bars use slots 0 and 1, always labelled.

## Not in this design

Sign-in, roles, invitations, budgets, recurring entries, editing entries, deposit funding, exports beyond today's CSV.

## It has failed if

- Any screen scrolls sideways at the widths in rule 31.
- An amount on screen differs from the database.
- Colour is the only way to tell two things apart.
