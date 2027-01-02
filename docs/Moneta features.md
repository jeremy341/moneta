# Moneta: all features and reference context

This is the complete feature list. It replaces the shorter tables in the other two files where they differ.
Release numbers are the proposed build order.

## Reference 1: HCBScan (by Rowan / 3kh0)

- Ship post: https://hackclub.enterprise.slack.com/archives/C0M8PUPU6/p1738187949429879 (January 2025)
- Site: https://hcbscan.3kh0.net
- Code: https://github.com/3kh0/hcbscan (Nuxt/Vue, GPL-3.0)

Features listed in the README:

- Search organizations by name, handle or ID
- View all information about an organization, including details not normally shown
- Explore recent activity and transactions
- See how much money is held within HCB
- Support for third-party instances

Ideas the ship post listed as "in the works" (not confirmed as built):

- Actions and active orgs in the past 24 hours
- Auto-updating total balance and public orgs
- Search by org name, transaction and maybe cards
- Recent transactions on org pages
- Search orgs by a member's name
- Animations
- More exact activity feed entries

## Reference 2: HCB Search (by Miggy)

- Ship post: https://hackclub.enterprise.slack.com/archives/C0M8PUPU6/p1796845322012509 (9 December 2026)
- Replay announcement: https://hackclub.slack.com/archives/C0M8PUPU6/p1797126039844589
- Site: https://hcbsearch.shymike.dev
- Code: https://github.com/ImShyMike/hcbsearch (license not checked)
- MCP: https://hcbsearch.shymike.dev/mcp
- History replay: https://hcbsearch.shymike.dev/charts/replay
- Example org page: https://hcbsearch.shymike.dev/org/hq

Features from the posts:

- Flexible search over organizations, transactions, users, cards, grants and more
- Charts, insights and stats
- MCP server
- Gource-style replay of HCB's history

In the ship thread, the author said they chose not to extend contractor tracking, partly for privacy reasons.

## Moneta's full feature list

### Programs
| Feature | Release |
|---|---|
| Directory of all YSWS, live and ended | 1 |
| Search and filters | 1 |
| Program page: start and end date, status, category, links | 1 |
| Time tracker used, when tracking started, teams allowed | 1 |
| Countries, ships, hours, shippers, approval dates | 1 |

### Money
| Feature | Release |
|---|---|
| Budget estimate (approved hours x $8.50), also without a transparent org | 1 |
| Estimated payout and remainder | 1 |
| HCB actuals: income, spending, transfers, balance | 2 |
| Spending breakdown by type | 2 |
| Org pages, search by name, handle or ID | 2 |
| Transaction search and recent transactions | 2 |
| Card charges and grants, without cardholder or recipient names | 2 |
| Fines per program | 2 |
| Total money held across public orgs | 2 |
| Money map of transfers between orgs | 4 |
| Replay of money movement over time | 4 |

### Activity
| Feature | Release |
|---|---|
| Ships, hours and shipper counts over time | 1 |
| Last 24 hours: actions and active orgs | 2 |
| Charts, insights and platform stats | 2 |
| Events and announcements marked on charts | 4 |

### Compare
| Feature | Release |
|---|---|
| Side-by-side comparison | 3 |
| Program leaderboards (never people) | 3 |
| Best hourly rate overall | 3 |
| Cheapest rate for a given item | 3 |

### History
| Feature | Release |
|---|---|
| Rates and shop prices over time | 4 |
| Rule changes and change log | 4 |
| Archived pages from Wayback and archive.hackclub.com | 4 |

### Access and extras
| Feature | Release |
|---|---|
| Public read-only API | 3 |
| MCP server | 3 |
| Data export | 3 |
| Draft check for new YSWS ideas | 4 |
| Alerts | 4 |
| Corrections and removal requests | 4 |

### Further details raised in planning
| Feature | Release |
|---|---|
| Income sources: sponsors, donations, HQ transfers | 2 |
| Spending by category: prizes, shipping, events, fees, unassigned | 2 |
| Publicly credited organizers on program pages | 1 |
| Program repos and stars | 3 |
| Prize tiers and shop tracker (item prices in hours and dollars) | 3 |
| Cost per approved hour and per ship, duration, fastest growing | 3 |
| Estimate shown as a low to high range | 1 |
| Events per program and their cost | 4 |
| Time machine: page, rules, rates and shop on a past date | 4 |
| Draft check with budget forecast and risks | 4 |
| Alerts for new programs, large transfers and rule changes | 4 |
| Sign-ups and retention (only if HQ provides exports) | Open |

### Maybe later
- Support for other people's instances
- Animations

### Deliberately left out
- Searching users, or orgs by member name
- Per-person pages, spend totals or leaderboards
- Cardholder, recipient or contractor data
