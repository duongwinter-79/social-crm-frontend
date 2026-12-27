# Changelog

## 2026-12-27

### Fixes from the review of this release

- Opening another person from a person's page no longer carries over what was typed. Every page now starts fresh when its address changes.
- Trying again after the connection was lost no longer records the same receipt twice.
- A receipt that still waits when an application ends can be confirmed or rejected. Before, it could only be read.
- Dialogs stay open with the reason when saving fails, instead of closing. They keep the keyboard inside, close with Escape and return the focus. A click beside a dialog with fields no longer closes it.
- When somebody else saved a check first, the dialog shows what they saved and keeps what you typed. In "Chăm sóc" it says that nothing was saved and to open the window again.
- A document read into a new order keeps what was typed meanwhile. "Bỏ dữ liệu đã điền" takes only the document's values out.
- When a Form names a phone that somebody already has, "Tạo ứng viên" names that person. Staff use that record, or write why two people share the phone. Everybody with the phone is listed.
- A person at the contract step or later without a slot, from before slots existed, can be given one.
- Ứng tuyển, contract, visa and flight are locked while a person is paused, as the server refuses them anyway.
- The history of an order can be read to its beginning. Lists refresh after a person's details, an order or a Form file change.
- A page that fails shows a message and "Tải lại trang" instead of a blank app. An order state or notification this version does not know no longer breaks a page.
- "Không tìm thấy hồ sơ này" in "Chăm sóc" appears only when the record is really gone, not when loading fails.
- **Deploy together with the backend from the same date.** That backend refuses to save an application step from the older web app. Staff reload open tabs after the update.

### Comparing and merging duplicate records

- An admin sees on a record when another one has the same phone, and can compare the two side by side: contact details, step, source and what each one holds.
- "Gộp vào hồ sơ này" is offered when the name matches too and the other record is still empty. Otherwise the dialog says why both are kept.
- The merged record moves to the archive and the main one links to it. "Hoàn tác gộp" there brings it back.
- The warning that the AI found a phone already in use now links to that record instead of showing its id.

### Conversations wait until staff link them

- Someone new who writes on Zalo or Facebook no longer gets a record at once. The conversation shows "Chưa liên kết hồ sơ", and a button in the list shows only those, with their number.
- Recruiters and admins press "Gắn hồ sơ" to choose an existing record or create a new one. Other roles see the conversation but cannot link it. A link cannot be moved to another record.
- When the phone already belongs to somebody, the dialog names that person. Staff link to that record, or write why two people share the phone.
- A person can have several conversations, also on one channel. The inbox and the person's page let staff choose between them.
- The history shows when a conversation was linked.
- Needs the backend from the same date. Deploy that first.

### Document staff and finance staff share contract, visa and departure

- Both can fill in "Hợp đồng và visa" and "Lịch bay", and confirm a departure. "Chi phí" stays with finance staff and admins.
- The next step after the visa is shown as document staff's. Their dashboard also links to people without a flight and to departures to confirm.

### Exceptions to single criteria

- Checking someone against an order now lists every criterion they miss, with what is asked for and what is on file. Nominating stays locked until each one has an approved exception.
- Recruiters request exceptions for one or several criteria at once. Order managers record the factory's answer and its conditions. Admins verify the conditions and approve or refuse each one, but never their own request.
- When the person's data or the criteria change, only the exception concerned has to be requested again.
- Health, a false profile, being under 18 and missing data cannot be excused.
- Confirming the factory's position works the same way. An application made with exceptions says so.
- New bell groups for requests that wait for the factory, wait for a decision or have been answered.
- Needs the backend from the same date. Deploy that first.

### Receipts

- "Chi phí" shows the agreed amount, what has been confirmed and what waits. Each amount received is recorded on its own, with an optional receipt number, and counts once finance staff or an admin confirm it. A rejected one stays in the list with the reason.
- Costs of earlier applications stay visible below and cannot be changed. A deposit status set by hand earlier, such as "Đã hoàn cọc", is shown as history.
- Amounts can be typed as 25.000.000 or 25,000,000. The amount is repeated under the field so that a missing zero is noticed.
- The bell reminds finance staff and admins of receipts to confirm.
- The separate page `/training-finance/:id` is gone. Its texts no longer appear in the text settings.
- Needs the backend from the same date. Deploy that first.

### Positions, new checks and reserves

- An order can be divided into positions on the "Tiêu chí" tab. Each has its own criteria and number of people, and can be stopped, continued or deleted. Orders without positions look the same as before.
- When nominating, each position is compared separately. "Để nhà máy xếp vị trí sau" leaves the choice to the factory. The worker's choice and the factory's choice are recorded side by side, then "Xác nhận vị trí" confirms it.
- When the criteria change, people who have not passed the interview are marked "cần đối chiếu lại" on the order, on their own page and in the bell. "Đối chiếu lại" saves the new result and does not move anyone.
- "Đăng ký dự bị" puts a person on an order's reserve list, also when the order is full. Reserves are listed apart from the nominated candidates.
- Needs the backend from the same date. Deploy that first.

### Slots

- "Phân suất", "Đưa vào danh sách chờ suất" and "Nhả suất", each with a reason, on the order's candidate list and on the candidate's application. Only admins see the buttons for now.
- Order progress counts the slots given out, not everyone who passed the interview. It also shows how many people passed and wait for a slot, and how far an order is above its quantity.
- The next step and the contract dates stay closed until the person has a slot. The page says so.
- An ended application whose slot was not released shows "Suất chưa nhả". Each application lists its slot history.
- The bell reminds admins of people who passed the interview and have no slot.
- Needs the backend from the same date. Deploy that first.

### Order status, deadline and recruitment rounds

- Orders show their code, one of six statuses and the deadline. The list filters by status and finds an order by its code.
- An order has five tabs: overview, criteria, candidates (also the ended applications), interview schedule and change history.
- Buttons open, pause, close and reopen an order. Only an admin sees the button to reopen.
- "Tạo đợt tuyển mới" copies the factory, the job and the criteria. The number of people, dates, pay and cost are entered again, with the previous values shown as a hint.
- After reading a Word file for a factory that already has orders, the new order can be linked as a new round.
- Saving an order sends only the changed fields, so two people editing different fields no longer undo each other.
- Needs the backend from the same date. Deploy that first.

### Excel import, sources and dashboard

Needs the backend from the same date. Deploy that first.

- new button **Nhập Excel** on the candidate list, for recruiters and admins: choose a file, a sheet, the row with the headings and the columns, look at every row with its problems, then create the new people. People who are already in the CRM are never changed, and their row links to them
- the birth date, address and work details from the file are offered on the form as "Chưa xác minh" until staff use and confirm them
- new sources **Trực tiếp** and **Excel**. The list, the filter and the candidate page show where a person came from, not only the chat channel. "Mini App" is gone from the filter
- the dashboard starts with the last 7 or 30 days: people received, hot, waiting for an interview, unread chats, a chart per day and **Nguồn tiếp nhận**, which always lists Zalo, Facebook, TikTok, Trực tiếp and Excel. Each number opens the matching list
- **Bắt đầu từ đây** gives each role its first screens. It replaces the role queues, which only counted the first 12 records
- the menu has two groups, "Công việc hằng ngày" and "Dữ liệu và hệ thống". "Ứng viên tiềm năng" is now "Hồ sơ ứng viên", and the admins' old import is "Nhập file cơ bản". A name changed in the text settings stays as it was set there
- the old import no longer offers "Cập nhật ứng viên", because it no longer changes existing people

### Exact ages, decimals, document validity and issues

Needs the backend from the same date. Deploy that first.

- **Ngày sinh** is typed as day/month/year and fills in the birth year. A day that does not exist, a future day or a birth year that does not match is not saved. Every screen shows the age on that day
- height and weight take up to two decimals, with a comma or a dot. An unusual value gets a note but can be saved
- judicial record no. 2 is valid for six months from its issue date. The expiry date is calculated, and the issue date is no longer filled in with today
- editing a confirmed form asks for a new confirmation, with a button on the documents tab for staff who may confirm
- a refused save on the documents list, the form and an order now shows the reason from the server instead of breaking the page
- new section **Vướng mắc** on a candidate, for the order, the documents and the cost: "Chưa kiểm tra", "Đạt" or "Có vướng mắc", with a reason, a person responsible and a due date. The bell shows issues that are due, and the candidate list has the filter "Có vướng mắc". The section can be moved or hidden in a template, with the id `reviews`

### Flight details, departure corrections and care after departure

Needs the backend from the same date. Deploy that first.

- a flight also has a time and a number, both optional
- **Đính chính xuất cảnh**, under a confirmed departure: accountants and admins ask to change the date or to undo a mistaken confirmation, with a reason and evidence. Document staff or another admin decide. Nobody can approve their own request
- new page **Chăm sóc sau xuất cảnh** for operations managers and admins: people who have left, filtered by month of departure, person responsible, status and who is due. Each person has contact details abroad, a next contact, work to handle and a care log. The form keeps its own phone number
- the bell shows corrections to decide and people abroad who are due for a contact
- template page ids `care` and `care-detail`
- a confirmation dialog taller than the screen scrolls

### Daily work on candidates and orders

Needs the backend from the same date. Deploy that first.

- **+ Thêm ứng viên** adds a person with a name, a phone and a source. If the phone is already in the CRM, it offers to open that record
- the candidate list can be filtered by score level, "Chưa có lịch bay", "Đến hạn xác nhận xuất cảnh", "Ưu tiên xử lý riêng" and "Đang tạm dừng", and sorted by newest, oldest or score. The CSV export follows
- on a candidate, **Tạm dừng hồ sơ**, **Tiếp tục xử lý** and **Ưu tiên xử lý riêng** ask for a reason. A paused record shows why and hides the steps
- the next step names the team responsible for it
- new sections on a candidate: **Ghi chú tư vấn**, **Lịch sử xử lý** and **Đơn quan tâm và đơn gợi ý**. They can be moved or hidden in a template like the others. A template saved before shows them at the end of their tab
- **Các bản Form đã xác nhận** opens earlier confirmed versions of the form
- the order list can be searched, without accents too, and filtered by recruitment status, region and gender
- an order has contract length, allowances, deductions, expected cost, what it covers and a contact person
- the reason a candidate does not fit an order is shown in Vietnamese in the order list

### Ending an application and applying again

Needs the backend from the same date. Deploy that first.

- **Đóng ứng tuyển** in the "Ứng tuyển" section replaces "Rút & tư vấn lại" and the closed statuses in the step list. It asks what happened and why, and says what follows. Cancelling and moving to another order are for admins
- **Ghi vắng phỏng vấn** and **Hoãn phỏng vấn** record what happened and keep the application open
- without an open application, the section checks the person against an order first, shows the result in plain words, and nominates from there. A poor match warns but does not block. Orders that no longer recruit cannot be chosen
- a signed form is no longer asked for here. The server only needs the form's required data, since 2026-10-29
- **Các lần ứng tuyển trước** lists earlier applications with their reason and dates. **Ứng tuyển lại** starts a new one for the same order
- a closed application's contract, visa, flight and costs no longer appear as the current ones

## 2026-12-26

### Contract, visa and flight are separate from costs

Needs the backend from the same date. Deploy that first.

- the old "Đào tạo & tài chính" part of a lead is now three sections: **Hợp đồng và visa**, **Lịch bay** and **Chi phí**
- a planned flight date no longer marks anyone as departed. **Xác nhận đã xuất cảnh** does, with the actual date and a note. The section lists what is still missing
- **Chi phí** is only shown to accountants and admins, and unpaid costs never hold anyone back. Document staff enter the contract and visa, accountants the flight and the departure
- costs are gone from the progress bar and the suggested next steps
- if someone else saved first, the screen says so and loads the latest information

### Signing out clears what was loaded

- everything loaded for one person is dropped when they sign out or another person signs in. Before, the next person on the same tab could briefly see the previous one's data, such as full phone numbers their role hides

### Lead CSV export matches the screen

Needs the backend from the same date.

- **Xuất CSV** also sends "hide unnamed" and "awaiting signature", so the file holds the leads on the screen

### One app: Sao Mai Connect is now the CRM's "Hội thoại" screen

Needs the backend from the same date. Deploy that first.

- `apps/connect` is gone. Its inbox replaces the old Zalo-only conversation page, at the same address, `/conversations`
- one list for Zalo and Facebook, with a channel filter and **Chưa đọc**. Search finds a name, phone number, candidate code or words in a message
- buttons at the top of a chat switch between the same person's channels
- **Mở hồ sơ** and **Về hội thoại** go between a chat and its lead, and return to the same chat, filters and unsent text
- unread count on the menu item and in the tab title, and browser notifications on every CRM screen, for people who have opened the inbox before. Tabs away from the inbox share one live connection
- the screen is in Vietnamese and English. Enter sends and Shift+Enter starts a new line, as in Connect
- admins find the AI status, extracted data and raw webhook data under **⋯** in a chat, on a computer. The filter by AI status is gone
- links to `/conversations?threadId=…` keep working
- `VITE_CONNECT_APP_URL` and `VITE_CRM_APP_URL` are no longer used. The old Connect address needs to be closed or redirected

## 2026-12-25

### Archive a lead

Needs the backend from the same date, with its migration. Deploy that first.

- lead details, admins only: **Thao tác hồ sơ → Lưu trữ hồ sơ** takes a lead out of the working lists, with a reason and an explanation. A duplicate names its main lead
- lead list, admins only: a **Lưu trữ** tab with the archived leads, searchable and filtered by reason
- an archived lead opens as before, with a notice of why and by whom, and **Khôi phục hồ sơ**. Its status cannot be changed meanwhile
- uploading a form that matches an archived lead says so and does not let it be picked
- Connect: a conversation whose lead is archived as a duplicate links to the main lead

### Sao Mai Connect: AI comparison

Needs the backend from the same date.

- **AI comparison** at the top of a conversation shows what the AI read in the chat next to the CRM, with the message that says it
- what needs checking comes first: a value that differs from the CRM, chats that gave different values, or a phone number another lead already has
- it changes nothing. **Open lead in CRM** is where a value is corrected or verified

### Quick replies, unread filter, order progress and notifications

Needs the backend from the same date, with its migration. Deploy that first.

- Connect: **Quick replies** under the reply box. Save the replies you type often, then search, edit, archive and restore them. Choosing one only fills the reply box. Each person sees only their own
- Connect: **All / Unread** above the conversation list
- CRM orders: a progress column, and the same numbers on the order page. They count candidates who passed the interview against the quantity wanted
- CRM header: a bell with the work that needs attention, limited to what the role may handle, checked every minute
- new optional setting `VITE_CONNECT_APP_URL` for the CRM: makes the unread line in the bell open Sao Mai Connect

### CRM and Sao Mai Connect: new look

Both apps follow the SAOMAI CRM V12.16 design handover. No API, permission or workflow changes.

- shared: brand blue and navy palette, system font, smaller radii, 13px minimum for most text, 44px controls on phones
- CRM shell: grouped sidebar, breadcrumbs, a header search that opens the lead list (press `/`), and a bottom navigation bar on phones
- leads: status filter with counts, score rings, clickable rows, cards on phones
- lead details: one identity card with the progress line, then a **Việc cần làm** box with the next step and what blocks it
- orders: compact table, and a summary card above the order form
- conversations: list and chat side by side at full height; on phones, one at a time with **Danh sách** to go back
- dashboard: coloured work queues first, status counts as bars
- sign-in: one short card instead of the product description and technical notes
- Connect: navy top bar, separate list and chat cards, pale-blue replies, a labelled **Send** button, and no more Google Fonts request
- removed from the CRM shell: the Settings and Help buttons that did nothing, the developer information strip, and the made-up e-mail address under the user's name
- the candidate portal shares the palette, so its colours change too
- an active UI template still overrides the built-in colours

## 2026-12-16

### Sao Mai Connect: photos and files in the conversation

- photos, GIFs and stickers show in the conversation instead of "Photo (view in the CRM)". Click one to see it large and save it
- voice messages and videos play in place; files have a **Save** button and keep their own name
- a file that has expired, could not be loaded, or cannot be shown by the browser (for example an iPhone HEIC photo) says so, with **Try again** or **Save**
- a file over 50 MB shows a highlighted note that it was not kept and what to do
- **Photos and files: up to 50 MB** under the reply box explains the limits (size, iPhone photos, voice formats). Customers do not see Connect, so it can also put a ready-made note for them in the reply box; staff send it themselves
- the conversation stays at the newest message while its photos load
- needs the backend from the same date, with its migration

## 2026-12-15

### Sao Mai Connect: unread messages and notifications

- every channel is loaded at sign-in, not only the open tab. The number on a channel tab is now the **unread** conversations; before, it was the total, and only after opening that tab
- conversations with new messages are bold with a count, and the browser tab shows the number, for example "(2) Sao Mai Connect"
- **Turn on notifications**: a desktop notification when a customer writes while you are in another tab or program. Clicking it opens the conversation. One per conversation, and it closes once the conversation is read
- a conversation is read when its newest message is on screen in a window you are using, on all your devices at once
- notifications need Connect to be open in a computer's browser. They do not work on phones or when Connect is closed
- needs the backend from the same date, with its migration

### Sao Mai Connect: profile photos

- the conversation list and the open conversation show the contact's Zalo or Facebook photo. The coloured initials stay while it loads and when there is no photo
- a new contact's photo appears by itself a moment after their first message
- photos load only when they come into view, and the browser keeps them for a week
- needs the backend from the same date, with its migration. Zalo photos also need `ENABLE_ZALO_AVATARS` there

### Sao Mai Connect: safe sending, correct order, and a warning when messages stop

- a reply can no longer reach the customer twice: each one gets its own id, and the server never sends the same id again, even after a lost connection or a double retry
- a reply that fails stays in the conversation with the reason, **Try again** and **Remove**. It no longer goes back into the text box
- a reply the platform did not answer is marked as not confirmed, because the customer may have it. It settles by itself when the platform reports the message. **Send again** first withdraws it, and sends nothing if it turns out to be delivered
- the list marks conversations that hold a reply that was not sent
- messages are shown in the order they were sent, with that time, also when one arrives late. The CRM's conversation views show the same time
- a bar at the top warns when Facebook messages stop arriving, when access to the Page is lost, or when messages could not be saved, and says what to do meanwhile
- the newest reply says "Sent". A reply refused because the reply time has passed explains that in plain words instead of the platform's error
- photos, stickers and files show a plain name instead of "[Image]"; "1 new message" now always goes to the newest message
- needs the backend from the same date, with its migration

### Sao Mai Connect: live updates

- new messages appear the moment the server stores them, in the open conversation and in the list, also while the tab is in the background
- if the live connection drops, Connect reconnects by itself and reloads what is on screen, so nothing is missed. Meanwhile it checks every 5–8 seconds as before, and shows "Reconnecting…" after 5 seconds
- while live, the regular checks run once a minute, so an open tab makes far fewer requests
- needs the backend with `GET /connect/stream`

### Sao Mai Connect: Facebook tab

- the **Facebook** tab is live beside Zalo, with its own conversations, count and search. Replies go through the Facebook Page; a reply Facebook refuses shows the reason and keeps the draft
- the reply hint names each channel's limit (Zalo 7 days, Facebook 24 hours)
- on phones the top bar shows only the logo, so both channel tabs fit
- new messages show as soon as you return to the Connect tab (Zalo and Facebook); before, they waited for the next check, up to 8 seconds later
- a sent reply leaves the box at once and shows only as the "Sending…" message; it returns to the box if the send fails. You can type the next reply while one is sending
- needs the backend from the same date; with Facebook off on the server the tab is empty

## 2026-11-10 (2)

### Lead workbench — "Rớt đơn" returns to "Đang ghép đơn" (customer correction)

- on "Rớt đơn" the only action is now **← Quay lại Đang ghép đơn** (backend: `interview_failed → matching`), and the banner reads "Chỉ được phép quay lại Đang ghép đơn"

## 2026-11-10

### Lead workbench — Back button for lead status; "Rớt đơn" returns to "Đã phỏng vấn"

- new **← Quay lại {previous status}** button beside the status actions, from `previous` on `GET /leads/:id/transitions`; it moves the lead back one step on the status line. Shown to users who can change lead status, never on `new`, `departed` or `disqualified`
- on "Rớt đơn" the only action is now **← Quay lại Đã phỏng vấn**, and the banner reads "Chỉ được phép quay lại Đã phỏng vấn" (was Đã liên hệ)
- the status actions sit below the status cards up to 2xl screens, so the cards no longer squeeze when there are three or four actions

### Lead details layout — drag-and-drop editor in UI templates (Elementor-style page layout)

- new **Layout** tab in **Admin → UI templates**: the lead details screen as one column per tab, with blocks dragged to reorder them or move them between tabs, tabs dragged to reorder them, **Full / Half** width per block, **Hide**, **Add tab** (Vietnamese + English name), **Remove** (blocks go back to their own tabs) and **Reset to built-in**. Pointer, touch and keyboard drag (`@dnd-kit/core` 6.3.1, `@dnd-kit/sortable` 10.0.0, `@dnd-kit/utilities` 3.2.2), plus a **Move to** menu on every block; screen-reader announcements name the block and tab
- the layout is part of the template: live preview, save, activate for everyone, use default, duplicate and JSON import/export all carry it (older `.crm-template.json` files without a layout still import)
- lead details now renders from the layout (`templates/lead-details-layout.ts`): ten blocks (AI extraction, FORM CHUẨN entry, dossier & standard form, documents, application, training & finance, lead summary, verified snapshot, conversation, ask AI) in four built-in tabs. With no template the screen is the same as before. A stored layout is reconciled with the code every time: unknown ids are ignored and a block the layout does not place goes back to its tab, so a layout cannot lose a block. FORM CHUẨN entry cannot be hidden. Tabs with nothing visible are skipped and the page opens on the layout's first tab
- half-width blocks pair up only when the content area (not the window) is at least 48rem wide, and stack below that: no sideways scrolling at any width
- safe mode (`?crm-safe-mode=1`) shows the built-in layout
- admins get a **Customize layout** link on every lead; it opens the editor on the Layout tab (and starts a template when none exists yet)
- new hooks for template CSS/JS: `[data-crm-section]` (tab buttons), `[data-crm-tab]`, `[data-crm-block]` + `[data-crm-width]`
- `CandidateWorkbench` takes sections in the order given and supports tabs with their own label
- verified: `tsc` clean, vitest 69/69 (14 new: layout reconcile, editing helpers, template file round trip), production build; Playwright against the real backend + Postgres: reorder within a tab, move across tabs (incl. into an empty new tab), reorder tabs, keyboard pick-up/move/drop, Escape cancels, FORM CHUẨN has no Hide, save → canonical JSON in the database, live preview on a real lead (tab order, custom tab, half blocks side by side, hidden block gone), safe mode, 390px phone with no horizontal scroll; a non-admin receives the active layout and cannot change it (403)

## 2026-10-27

### Session — idle sign-out now really ends the session

- **gap:** the 30-minute idle timeout only cleared the in-memory access token. The refresh cookie stayed valid, so pressing F5 on the login page silently signed the user back in
- idle sign-out now also revokes the server-side refresh session (`POST /auth/logout`, cookie-authenticated); `apiClient.revokeServerSession()` is wired in via `startSessionLifecycle({ onIdleTimeout })`
- a browser left signed in past the timeout (laptop asleep, browser closed) is caught on the next page load: `bootstrapSession()` revokes the session instead of restoring it and shows "Signed out after inactivity"
- activity is shared across tabs (`localStorage` key `social-crm.last-activity`, written at most every 15 s, cleared on sign-out). Previously a background tab signed out the operator working in another tab after 30 minutes
- token refreshes no longer count as activity: background polling used to reset the idle clock on every refresh, so screens that poll (dashboard, documents, extraction status) never timed out. Only a fresh sign-in or real input (mouse, keyboard, click, touch, scroll) resets it
- a token refresh that completes after a sign-out is discarded (session epoch) and its rotated session revoked, so an in-flight refresh can no longer sign the user back in; the sign-out reason is kept instead of being overwritten with "expired"
- `/auth/logout` no longer triggers a pointless token refresh first
- **refresh hang fixed (pre-existing):** a 401 from `/auth/refresh` made the client await its own pending refresh forever, so a tab whose session was revoked or expired hung on every request instead of signing out. Auth endpoints' own 401s are no longer retried
- **multi-tab refresh race fixed:** all tabs share one refresh cookie and the server rotates it on every refresh (access tokens last 3 minutes), so two tabs refreshing together made one of them send an already-rotated cookie. Refreshes are now serialised across tabs with the Web Locks API; a tab that waited reuses the token another tab just obtained instead of refreshing with a stale cookie
- **refresh hardening:** auth requests time out after 15 s and a tab waits at most 20 s for another tab's refresh before proceeding alone, so one frozen tab cannot stall the rest; a refresh is tied to the session it started in and can never sign out a newer session; a 401 on a request sent with an older token is retried with the token this tab already adopted (same user only) instead of rotating the session again; `/auth/logout` takes the same cross-tab lock so it always revokes the newest session
- **idle sign-out revokes first:** the server session is revoked before the local session is cleared and other tabs are told, so no tab can reload and restore it in between; a tab that ran a template script reloads if it switches to a different user via another tab's sign-in
- **template previews belong to their admin:** a stored preview applies only to the admin who started it and is discarded when anyone else signs in on that tab (a session can end while no page is open, e.g. browser closed)
- reopening the template editor keeps the script that is running in the preview; the remembered sign-out reason is always consumed so it cannot resurface on a later visit; after a template script has run, only an idle sign-out re-revokes the session before the reload and no logout is broadcast to other tabs
- verified: vitest 50/50 (6 idle tests, 6 auth-recovery tests: refresh hang, cross-tab lock skip, frozen lock holder, newer session protected, adopted-token retry, refresh-then-retry); Playwright against a real backend with a fake clock: idle sign-out + revoked session + F5 stays signed out; stale session on load not restored; active session still restored on F5; idle background tab does not sign out an active tab; both sign out once both are idle (repeated 3×)

### Runtime UI templates (customer request: Elementor-style templates they can switch and edit with JS, without changing functionality)

- new **Admin → UI templates** editor (`/ui-templates`, full admins only): create, import/export (`.crm-template.json`), duplicate, live-preview in your own browser, activate for everyone, switch back to the default look, delete. A template holds colour tokens (accent / neutral / success / warning / danger), font, brand name, tagline and logo, plus custom CSS and custom JS
- **themeable palettes**: `tailwind.config.js` now routes `slate`, `indigo`, `blue`, `emerald`, `green`, `amber`, `yellow`, `rose` and `red` through `--crm-<palette>-<shade>` CSS variables whose defaults are Tailwind's own values, and literal colours in hand-written CSS / arbitrary classes that matched a palette shade were switched to the same variables. Every existing screen becomes themeable without touching its classes. With no template active, screenshots of login, dashboard, leads, lead workbench, dossier, orders, order detail, conversations and UI-text pages match the previous build to within 1/255 per channel (colour rounding only). The admin page differs only by its new "UI templates" card
- **template runtime** (`apps/crm-admin/src/templates/`): `TemplateProvider` applies tokens + CSS, runs custom JS for signed-in users with a small `crm` API (`onRouteChange`, `observe`, `addStyle`, `setToken`, `onCleanup`, `page/route/lang`, `user`, `template`) that auto-cleans on switch/preview, and isolates script errors (logged, shown to admins in a banner and the editor; the CRM keeps working)
- **stable hooks** for templates: `body[data-crm-page|data-crm-template|data-crm-safe-mode]`, `[data-crm-shell]` on the app frame, and `[data-crm-component|variant|tone]` on the shared `@social-crm/ui` primitives
- **safety**: template JS never runs on the login page (it loads the public, JS-free variant); `?crm-safe-mode=1` disables custom CSS/JS for the browser session so a broken template can always be fixed; sidebar and login page show the template's brand
- `@social-crm/api`: `UiTemplate*` types, `getActiveUiTemplate` / `getPublicUiTemplate` / admin CRUD client methods and React Query hooks
- docs: `docs/UI_TEMPLATES.md` (contract, API, safe mode, security model)
- **independent review fixes** (before merge):
  - the login page now gets validated tokens only: no custom CSS (an attribute selector on the controlled password input could leak typed characters) and no JS, even when a session exists; a signed-in user opening `/login` is redirected to `/dashboard`, which also covers a `/login` tab adopting another tab's sign-in
  - once a template script has run, any sign-out (manual, idle, expired, other tab) revokes the refresh session and hard-reloads `/login`, so listeners/timers/patched globals left outside the `crm` API cannot observe the next login; the sign-out reason survives the reload
  - the script no longer restarts on every access-token refresh (it was keyed on the per-refresh `user` object)
  - an admin's preview now survives a page reload (it was cleared while the session was still bootstrapping)
  - live preview follows colour/CSS edits as you type but only re-runs JS on an explicit "Run updated script in preview", so half-typed code (e.g. an unfinished loop) never executes
  - stale template fetches are ignored; a second Save right after creating a template works before the list refetches; the logo upload limit is 200 KB so it always fits the server's data-URI cap; removed a dead query invalidation
- verified: `tsc --noEmit` clean; vitest 38/38 (15 new: colour-scale generation, token → variable mapping, page ids, template file import, runtime lifecycle / cleanup / error isolation); production build; Playwright end-to-end against a real backend + Postgres (25/25 checks: editor preview, activation, other-user rollout incl. JS, login page without JS, safe mode, broken-script isolation, revert to default)

## 2026-08-06

### Training & Finance — remove training-progress tracking (customer "Xung đột rule" NOTE: "Bỏ phần theo dõi tiến độ đào tạo")

- the **Training start** (Bắt đầu đào tạo) and **Training progress** (Tiến độ đào tạo) inputs are removed from the Training & Finance editor (`training-finance-detail-page.tsx`), along with their form-state plumbing (type, empty form, record load, create payload, update patch)
- the journey phase rail (`journey-phases.ts` `trainingPhase()`) no longer reads `trainingProgress` — the "Đào tạo & tài chính" segment now derives from the deposit and visa signals only (fill fraction is `steps / 2`); the Orders order-first matching modal rail (`journey-workbench-page.tsx`) drops the `trainingProgress` projection
- shared `@social-crm/api` contract trimmed to match the backend: `trainingStartDate`/`trainingProgress` removed from `TrainingFinanceRecord`, the `PipelineRow.trainingFinance` shape, and the create-training-finance payload types (`client.ts`, `hooks.ts`)
- the money model (currency selector, amount paid/due, deposit status, remaining-balance) is untouched
- verified: `tsc --noEmit` clean (crm-admin); vitest 23/23 pass (incl. `journey-phases.test.ts` 8/8)

## 2026-06-11

### Leads inbox — name/phone search + unidentified-Zalo filter (customer "Gộp mục" review)

- the search input is relabeled **"Tên hoặc SĐT ứng viên"** (it always hit the backend's name+phone+id search; operators just couldn't tell) — the backend now also normalizes phone formats, so `+84 912 345 678` finds `0912345678`
- new **"Tài khoản Zalo chưa định danh"** Ẩn/Hiện filter, default **Ẩn**: hides placeholder-named Zalo intake rows with no phone and no fullName (sends `hidePlaceholderNames` to `/leads`); URL-param backed (`?hideUnnamed=0` to show), included in Reset
- `listLeads` / `useLeadsQuery` gain the `hidePlaceholderNames` param

## 2026-06-10

### Journey merged into the lead workbench (customer "Gộp mục" review)

- the standalone **Hành trình** surface is retired as navigation: the sidebar item is removed and `/journey`, `/journey/new`, `/pipeline`, `/applications*`, `/documents`, and `/training-finance` now redirect to `/leads`; `/journey/:leadId` redirects to `/leads/:leadId`
- the lead workbench's process sections are reshaped (`CandidateWorkbench` keys): the placeholder **Tuyển dụng** and **Tài chính** sections are replaced by
  - **Ứng tuyển** — the full application create-gate + status transitions (`ApplicationPhasePanel`, formerly Journey §3), placed right below Hồ sơ & Form
  - **Tiến độ & Tài chính** — the embedded Training & Finance editor (`TrainingFinanceDetailPage`, formerly Journey §4)
  - **Xuất cảnh** — a read-only departure summary (departure/visa dates from the training-finance record, edited in Tiến độ & Tài chính)
- the **"Mở hành trình"** buttons on Hồ sơ & Form now open the form-intake modal in place (upload / create / view form) instead of navigating to the Journey page
- the leads inbox gains a **"Tạo từ form"** toolbar button (edit-permission gated) hosting the create-candidate-from-form flow that used to live at `/journey/new`
- dashboard pipeline rows and workflow cards deep-link to `/leads…` (with status filters) instead of the removed `/journey…` routes
- kept: `journey-workbench-page.tsx`, `journey-phases.ts`, and the Journey modal still power order-first matching on the Orders page; `journey-page.tsx` (cohort board) is now unreachable dead code pending removal
- UiText: the six `lead.workbench.recruitment/finance.*` keys are replaced by `lead.workbench.application.*` and `lead.workbench.departure.*`

## 2026-06-09

### Journey — Training & Finance money UX

- the Training & Finance form (embedded in Journey §4) gains a **currency selector** (VND/TWD/USD), an **Amount due** field, currency-aware money formatting/parsing (VND whole; TWD/USD 2 decimals), and a live **remaining-balance** note
- `depositStatus` is now an **Auto / Manual** toggle: auto derives the status from the amounts (+ a "Deposit refunded?" flag) and shows it read-only; manual exposes the status dropdown — mirrors the backend resolver so the preview matches what is saved
- `orderType`, `depositStatus`, and `visaStatus` are manifest-backed `<Select>`s (canonical codes) instead of free text
- `Input` gains a `hint` prop; added helper hints on **Training progress** and the amount fields
- the **Reset** button no longer clears the Lead ID
- create is blocked until an application is linked (mirrors the backend entry gate), with a clearer message when the lead has no application yet

### Journey — rail summary + form-intake session

- the rail deposit line now shows a friendly status label with paid/due and currency (e.g. `Partial deposit · 10,000,000 / 25,000,000 VND`); the visa line is beautified with a `·` separator
- the staged form-intake session (upload → verify, in `application-detail-page.tsx`) is persisted to `sessionStorage`, so it survives closing the Journey modal or navigating away; seeded on mount, cleared on commit/cancel
- a staged session that died out-of-band (server 404/410) now self-heals on verify/commit — the operator is returned to a clean upload box instead of being stuck

### Journey — Create journey entry

- new `/journey/new` route + a **"Create journey"** button on the board: the same workbench shell in a no-lead "new" mode whose intake phase hosts the upload → create-lead flow; on commit it navigates to `/journey/:leadId`. Later phases show a "create the candidate first" placeholder until the lead exists
- `FormIntakeModal` gains a `createMode`; `ApplicationDetailPage` gains an `onLeadCommitted(leadId)` callback

## 2026-06-07

### AI snapshot panel — field policy from a single source

- the AI snapshot card (`features/leads/lead-ai-snapshot-card.tsx`) now imports `SUGGESTION_ROUTING`, `FIELD_DISPLAY_ALIASES`, `TRACKED_AI_FIELDS`, and `REVIEWABLE_AI_FIELDS` from `field-policy.generated.ts` — generated from the backend field manifest — instead of hand-maintained copies that had to be kept in sync by review
- fixed phantom "Đã lưu" rows: the JSONB sweep now renders only `REVIEWABLE_AI_FIELDS`, so non-reviewable scoring/merge inputs (age, dateOfBirth, address, jobNeeds, interests) no longer appear in the review surface as dead, never-actionable rows
- `field-policy.generated.ts` is an auto-generated artifact (do not hand-edit); the backend `test:field-policy-codegen` guard fails if it drifts from the manifest

### Candidate dossier — generated from the field registry

- the read-only candidate dossier (`features/leads/candidate-dossier-panel.tsx`) now renders `DOSSIER_FIELD_ROWS` from `dossier-fields.generated.ts` (generated from the backend registry) instead of a hand-maintained 30-row list
- new dossier fields now shown: `languages`, `alcohol`, `smoking`, `surgery`, `birthDefect`, `referrer`
- the form verify/confirm screen (`features/applications/application-detail-page.tsx`) gains the same six fields so operators can confirm/enter them; its commit-contract field list stays hand-maintained for now (different key shape: extraction `name` vs CandidateProfile `fullName`)

## 2026-06-02

### UI text — in-context editing (v2)

- added an admin-only **Edit text** mode (header toggle) that turns editable copy into clickable, highlighted spans on the real CRM screens, replacing the table-only editor as the primary surface
- added `<UiText id="…">` as the editable render seam: renders a bare string in normal mode (zero wrapper / no layout shift), a highlighted gear-affordanced span in edit mode
- added an anchored inline editor popover with EN/VI fields, a live word-level diff vs the code default, length + required-`{variable}` guards, and Preview / Save / Reset wired to the existing override mutations
- added edit-mode highlight states: amber = unsaved draft, indigo = saved override, rose = stale/unknown key
- extended `UiTextProvider` with `isEditMode`, `activeEditKey`/anchor, `openEditor`/`closeEditor`, and `statusFor` (session-persisted)
- converted the first in-context nodes: Journey board "Open journey" button + cohort title, candidate dossier titles, lead workbench dossier title (string-prop usages like `SectionHeader` eyebrow stay on `text()`)
- added a word-level diff utility with unit tests (word-boundary diff avoids Vietnamese diacritic noise)
- widened `SectionHeader` `title`/`eyebrow`/`description` to `ReactNode` so page-level titles can be edited in context
- expanded in-context coverage to page titles on Dashboard, Journey board, Leads inbox, and Orders catalog
- made all primary sidebar nav labels + hints in-context editable (Dashboard, Leads, Conversations, Journey, Orders, Import, Extract)
- widened `EmptyState` `title`/`description` to `ReactNode`
- fully converted the Journey workbench as a template: panel title, form Manage/Upload buttons, View dossier, Close, both phase helper texts, the candidate-not-found empty state, and the workbench links — leaving data-bound values, dynamic counts, phase-nav labels, and `aria-label`s on `copy()` by design
- expanded structural-text coverage across Conversations, Order detail, Orders list, Training-Finance detail, Leads inbox, and the full Lead workbench (page titles/eyebrows/descriptions, panel titles + subtitles, helper texts, empty/loading states)
- converted Import + Extract admin screens and the core user-facing modals: form-intake modal header + the full form-intake content (ApplicationDetailPage panels: upload, staged file, confirm fields, phone/name matches, create/apply/replace) and the dossier modal eyebrow — registry now ~137 editable keys (confirmation dialogs intentionally excluded)

### UI text — Phase 2 hardening

- added registry guard tests (run under `npm test`): every `<UiText id>` / `text("key")` referenced in source must exist in the registry; no duplicate keys; non-empty EN+VI defaults; default text within its own maxLength; plus a warning for unreferenced keys
- added a **Review drafts** sheet (opened from the preview strip) to see every staged draft with a per-language diff and Save all / Discard all in one step
- repositioned the `/ui-text-overrides` admin page as the bulk "manage all / cleanup" view; in-context "Edit text" is now the primary editing path

## 2026-06-01

### UI text overrides

- added a controlled UI text override layer for approved CRM admin strings: frontend registry, runtime provider, API hooks, and an Admin -> UI Text editor
- added session-local preview mode so admins can stage draft text, open affected screens, and exit preview before saving
- moved the editor to a dedicated admin-protected `/ui-text-overrides` screen and added a navigation tile from `/admin`
- polished the UI Text editor with clearer Vietnamese copy and route-based screen labels instead of technical component names
- corrected the default Vietnamese text for UI override registry keys and dashboard workflow fallbacks
- wired initial editable keys for app-shell navigation, selected Journey board labels, and dossier titles
- documented how to register new editable keys in `docs/UI_TEXT_OVERRIDES.md`

## 2026-05-30

### Journey consolidation

- collapsed the candidate lifecycle into a single **Journey** module: cohort board (`/journey`, one horizontal 5-phase track per candidate, fed by `/pipeline`) + single-candidate workbench (`/journey/:leadId`)
- retired the standalone Pipeline, Applications (list/create/status), form-intake, and Training & Finance screens — routes now redirect into Journey; deleted `applications-page.tsx`, `form-editor-page.tsx`, `matching-page.tsx`
- removed the standalone Matching console (`/matching` → `/orders`); matching is now order-first on Orders and candidate-first in Journey
- sidebar is now: Dashboard · Leads · Conversations · Journey · Orders · Import · Extract · Admin
- repointed dashboard + lead-workbench CTAs to `/journey/:leadId`

### Journey workbench UX

- workbench renders the five phases as an **accordion** — only the active phase shows its body, so the page no longer grows long; it opens on the candidate's current phase
- §1 Form intake now opens in a **popup modal** (staged upload → verify → commit) instead of inline
- §3 Application hosts the create-gate + status transitions inline (shared `application-logic` state machine); §4 embeds the training-finance milestone editor
- application delete is hidden for advanced applications (mirrors the backend guard); use Withdraw/Reject to close
- phase rail + shared candidate-workbench nav made responsive

### Order-first matching

- Orders rows gain an expandable **suggested candidates** panel (`GET /matching/suggest-candidates/:orderId` via `useOrderSuggestedCandidatesQuery`)
- "Open & link" opens the **Journey workbench as a modal** (the same `JourneyWorkbench` component the page renders), pre-targeted to that order and opening on the Application phase — so form upload / dossier / linking all happen in-context. (The earlier bespoke candidate-link-modal was a partial duplicate and was removed.)

### Lead workbench restructure

- lead-workbench now renders inside the shared section-nav shell with a real pipeline **status line** (grounded in the actual 11-state lead machine)
- removed the lead→orders suggestion panel from the workbench (backend engine kept, reused for order→candidates)
- **Basic info** now opens with an editable **Identity** block (full name, display name, phone, region) saved via the lead update — staff can correct core fields directly (important because extraction suggestions can be wrong and weren't rejectable). Duplicate phone shows the backend's 409 conflict in a toast
- **Open dossier / Xem hồ sơ** now opens a popup modal instead of navigating (in both lead-workbench and Journey §2)

### Reject AI extraction suggestions

- `FieldWithProvenance` and the AI snapshot card (`LeadAiSnapshotCard`) gain a **Reject / Từ chối** action next to Apply, calling `useDismissLeadAiSuggestionMutation` → `POST /leads/:id/ai-suggestions/:fieldName/dismiss`
- dismissed suggestions stop resurfacing; a success toast confirms

### Journey i18n

- localized the pipeline next-action and blocker strings on the Journey cohort board (`formatPipelineNextAction` / `formatPipelineBlocker`), including doc-type tokens in "Missing docs: …"

### Verify screen layout

- the form-intake verify screen ("Xác nhận hồ sơ ứng viên") replaced the long vertical table with a multi-column card grid (up to 3 across on desktop)
- the commit / match block (Ghi vào ứng viên đã chọn · Xác nhận & gắn hồ sơ · Huỷ và xoá file) now sits on top and the field-confirmation panel runs full width below it, so the cards have room and the modal scrolls far less

### Form intake → dossier flow

- in the form-intake modal's committed state, the action now opens the **dossier popup** ("Xem hồ sơ ứng viên →") instead of navigating to the lead workbench — the operator stays in the Journey flow

## 2026-05-27

### Training-finance workspace refactor

- split `/training-finance` into a dedicated milestone ledger plus `/training-finance/new` and `/training-finance/:recordId` create/edit detail screens
- moved the old inline `Create milestone record` panel out of the list page so the ledger stays focused on scanning records
- added a frontend API detail hook for the existing `GET /training-finance/:id` backend endpoint
- improved training-finance list metrics, filters, table readability, and application/order consistency guidance
- kept departure-date gating in the detail screen: departure still requires a linked application marked `ready_to_depart`

### Orders and confirmation UX

- split `/orders` into a paginated catalog list plus dedicated `/orders/new` and `/orders/:orderId` detail screens for create, view, and edit
- removed the duplicated create action from the Orders list and kept a single `New order` entry point
- added a reusable CRM confirmation dialog and replaced current browser confirmation boxes across application deletion, training-finance deletion, import apply/cancel, and extract apply
- changed application delete copy to `Delete record` / `Xóa bản ghi`
- disabled application row `Save` by default until the operator changes status, interview date, or reason

### Dashboard operations redesign

- replaced the old lead-window dashboard with an operations control surface backed by global dashboard aggregates and the pipeline API
- added attention cards for intake, form-ready leads, active applications, document blockers, and departure gaps
- added role queue summaries and a priority action table that links operators to the right lead, application, form, or training-finance workspace
- fixed dashboard status handling to work with lowercase backend status values instead of stale uppercase checks

### Admin correction controls

- added admin-only delete controls to the Applications table for records created by mistake
- added admin-only delete controls to the Training & Finance selected-record panel
- added correction guidance copy so normal status progression remains separate from destructive admin cleanup
- hid training-finance create/update submission from users without the finance role, matching the backend permission gate

### Training-finance application link

- added linked-application selection to training-finance create/edit forms and auto-filled the order from the selected application
- showed linked application status in the milestone ledger and selected-record summary
- blocked departure-date saves in the UI unless the linked application is `ready_to_depart`, matching the backend gate

### Application status transition UI

- limited each application row editor to the current status plus backend-valid next statuses, preventing operators from selecting invalid jumps like `matching -> ready_to_depart`
- marked terminal application statuses as read-only in the Applications table
- gated application create/update controls behind `manage_recruitment`, matching the backend role scope

### Ready-to-depart application status

- added `ready_to_depart` to the Applications table status filter and row editor
- added bilingual display text for the new application status so operators can mark an application as ready before training-finance can complete departure

### Lead workbench flow cleanup

- moved the full form-derived candidate dossier out of the lead workbench into a dedicated `/leads/:leadId/dossier` route
- replaced the embedded dossier body on the workbench with a compact dossier summary and direct links to the dossier or form upload flow
- changed the workbench conversation panel so messages are hidden by default and only mounted after the operator clicks "Show conversation"; a separate button opens the full Conversations page for the selected thread
- kept the manual AI question and lead-stage matching areas on the workbench, but reduced always-visible document/conversation weight
- added a shared contextual navigation bar between Form, Candidate dossier, and Application surfaces for a selected lead
- `/applications?tab=applications&leadId=...` now filters the application table to the selected lead so the Application workflow nav lands on a real editable application context

## 2026-05-26

### Permission helper + role-aware UI gates

- new `packages/api/src/permissions.ts` exposing `usePermissions()` hook plus pure `hasPermission(user, p)` and `hasRole(user, role)` helpers; matrix mirrors the backend `permissions.guard.ts` 1:1 (admin, recruiter, document_staff, finance_staff, user → admin_all / view_leads / edit_leads / verify_documents / manage_finance / manage_recruitment)
- exported `Role`, `Permission`, `usePermissions`, `hasPermission`, `hasRole` from the `@social-crm/api` index alongside the existing session helpers
- lead workbench gates wired through `usePermissions()`:
  - status-transition toolbar (per-status `Move to …` buttons) hidden when the operator lacks `edit_leads`
  - "Save verified qualification" button replaced with read-only hint when operator lacks `edit_leads`
  - "Upload application file →" CTA hidden entirely when operator lacks `edit_leads`
  - "Restore lead" button on the disqualified-banner hidden behind admin-only check; viewers/operators see an "Admin only" hint inline
- no other workbench affordances changed (transitions data still fetches; AI snapshot, dossier panel, lead summary all remain visible to viewers)
- frontend `vite build` clean; `lead-workbench-page` chunk grew ~2 KB (gzipped 17 kB)

### Candidate dossier panel on the lead workbench

- new `apps/crm-admin/src/features/leads/candidate-dossier-panel.tsx` rendering the form-derived dossier read-only, organised into 6 sections (Identity / Physical / Background / Family / Work / Wishes) with bilingual labels
- 30-row field metadata covering both typed columns (top-level on `candidate_profiles`) and soft keys (inside `softFields` JSONB); `readDossierValue` routes to the right source per row
- panel auto-hides when the lead has no dossier at all; within the panel, individual sections only render if at least one field is populated
- mounted on `lead-workbench-page.tsx` directly under `LeadAiSnapshotCard`
- subtitle directs operators to `/applications/detail?leadId=…` (remove file → re-upload) as the only way to edit the dossier — no in-place edit affordance

### Two-source Verify panel on the upload flow

- rewrote the Verify panel on `apps/crm-admin/src/features/applications/application-detail-page.tsx` to compare extracted form values against the current dossier with a per-field 3-state radio (**Keep** / **Use form** / **Edit**)
- 29 fields × 6 sections; form-wins default — radios initialise to `Use form` wherever the form has a value, else `Keep`
- override input adapts to field input type (text / number / select Male-Female / select Yes-No)
- new helpers in the page module: `readFieldValue`, `isNonEmpty`, `buildDossierFields` (constructs the typed + softFields payload from operator choices + overrides)
- "Reset all to form-wins" button restores the default selection
- updated `packages/api/src/types.ts`: `FormStandardExtractedFields` expanded to 15 keys; `VerifyPendingResult` now exposes `extractedSoft` and `currentSoft`; `CommitPendingFormPayload`: `applyFields` → `dossierFields`
- frontend `vite build` clean; `application-detail-page` chunk: 34.66 kB / 10.79 kB gzipped

### Applications workflow and form replacement

- rebuilt `/applications` as an operational Applications workspace with separate tabs for real candidate-to-order application records and form documents
- removed the unsafe formal suggested-order placement card from the lead workbench; operators now create applications from the Applications page by explicitly selecting both candidate and order
- added frontend creation gates that require a selected candidate, selected order, verified uploaded form, and eligible lead status before an application can be created
- added a Replace form section on the form detail page so an incorrect uploaded form can be staged, verified, and committed while the current verified form remains active
- disabled standalone Remove file when the form is already used by an application and replaced the warning copy with clearer guidance: upload a replacement so the application keeps a complete form record
- extended API types to expose active form version and application form-version evidence fields returned by the backend

## 2026-05-23

### Applications screen — hồ sơ ứng tuyển overhaul

- Renamed all display text from "standard form / form chuẩn" to "hồ sơ ứng tuyển" across the Applications page, lead workbench, and form editor.
- Replaced the free-text UUID lead input with a `LeadPicker` dropdown component (`src/components/lead-picker.tsx`). Shows `displayName · phone` and a short ID prefix; supports live search via `useLeadsSearchQuery`.
- Replaced the upload-only panel with a unified form register table (`getFormStandardRegister`) that shows all leads with an uploaded hồ sơ ứng tuyển — columns: Ứng viên, SĐT, Đơn đang ghép, Trạng thái hồ sơ.
- Added inline file actions per row: **View** (opens file in new tab), **Edit** (Word files trigger download; PDF files open inline), **Download** (direct download). Removed duplicate Open/Download buttons from the old Actions column.
- Added unlink flow with confirmation dialog: clicking "Xoá hồ sơ ứng tuyển" reveals a rose-tinted confirm/cancel block before calling `useUnlinkFormStandardMutation`.
- Right panel now shows an "Edit application fields →" primary button linking to the new form editor page.

### Form field editor (`/applications/:leadId/edit`)

- New route and page (`src/features/applications/form-editor-page.tsx`) for in-CRM editing of extracted form fields without download/re-upload.
- Pre-fills all fields from `mergedData` (verified values take priority over AI-extracted values).
- Provenance badges shown per field: green "Đã xác nhận" when the field is in `verifiedKeys`, indigo "AI đề xuất" when an AI suggestion exists.
- Fields covered: fullName, phone, gender, birthYear, height (cm), weight (kg), experienceField, experienceDetails, desiredIndustry, preferredRegion, desiredSalary, note.
- On save: name/phone written via `useUpdateLeadMutation`; all qualification fields written to `verifiedProfileData` + `verifiedKeys` via `useUpdateLeadQualificationMutation`. Returns to `/applications` on success.
- Route title registered in router as "Chỉnh sửa hồ sơ ứng tuyển" (lazy-loaded).

## 2026-05-13

### CSV export from leads and orders pages

- Added `apiClient.exportLeadsCsv` and `apiClient.exportOrdersCsv` that fetch the file as a Blob and parse `Content-Disposition` (including the RFC 5987 `filename*=UTF-8''` form) for the suggested filename.
- Added a shared `triggerBlobDownload` helper in `packages/api/src/downloads.ts` so JWT-protected endpoints can drive a real browser download via a transient anchor element.
- Added "Xuất CSV / Export CSV" buttons to the leads filter toolbar and the orders header. The leads button passes the current `search`, `status`, `source`, and `lang` so the downloaded file matches what the operator sees on screen.

### Lead disqualification UI — banner, reason form, restore button

- Replaced the immediate-patch behavior on the "Move to disqualified" toolbar button with an inline reason form. The operator types a reason and confirms; the backend rejects the patch when the reason is missing.
- Added a red `InfoStrip` that renders on the lead workbench whenever `lead.status === "disqualified"`, showing the recorded reason, the user who triggered it, the timestamp, and the previous pipeline state.
- Added a "Khôi phục về …" button inside the banner that calls the new `POST /leads/:id/restore` endpoint via `useRestoreLeadMutation`, reverting the lead to its `previousStatus` in one click. Disabled (with tooltip) when `previousStatus` is null — protects against legacy disqualifications recorded before metadata capture existed.
- Extended the `Lead` frontend type with `disqualifiedAt`, `disqualifiedByUserId`, `disqualifiedByUsername`, `disqualifiedReason`, `previousStatus`, and `verifiedKeys`.

### Triage chip vocabulary cleanup

- Renamed the suggested-orders rejection chip from "Bị loại / Rejected" to "Không hợp đơn này" so it stops colliding with the lead-pipeline state "Đã bị loại / Disqualified".
- Routed `preliminaryFit` and `conclusion` badges in suggested-orders through `formatEnum` so values like `insufficient_data` / `not_fit` / `high_priority` render as "Chưa đủ dữ liệu xác minh" / "Không phù hợp" / "Ưu tiên cao" in VN mode.
- Added enum labels for `promising`, `needs_review`, `insufficient_data`, `not_fit`, `high_priority`, `conditional`, `limited` to `i18n/index.tsx`.

### i18n field-label refactor (Vietnamese coverage)

- Centralised field labels, enum-valued field detection, boolean field detection, and numeric unit suffixes in `i18n/index.tsx`. Added four new helpers on the `useI18n()` context: `formatFieldLabel`, `formatFieldValue`, `formatChannel`, `formatConfidence`, `formatExtractionSource`.
- Removed the raw mono field-name line (`jobNeeds`, `heightCm`, etc.) from each row in the AI snapshot card; the human label is enough and the raw key is preserved as a `title` tooltip.
- Updated `lead-ai-snapshot-card.tsx` and `field-with-provenance.tsx` to use the new helpers — confidence badges (`high`/`medium`/`low`), source badges (`deterministic`/`ai_llm`/`webhook`), array values like `["labor_export","consultation"]`, booleans, and numbers with units now all render in the active language.
- Added enum labels for `labor_export`, `consultation`, `domestic_job`, `visa_only`, the four channel values (`zalo`, `facebook`, `miniapp`, `tiktok`, `website`, `gioi_thieu`), and the three region values (`north`, `central`, `south`).
- Updated `leads-page.tsx` to translate the channel filter dropdown, the table source cell, and known enum tag badges via `formatChannel` / `formatEnum`.

### CNV removed from the operator UI

- Deleted the `/integrations` route, sidebar nav entry, icon variant, and admin-only filter branch in `apps/crm-admin/src/app/router.tsx`.
- Deleted `apps/crm-admin/src/features/integrations/integrations-page.tsx` along with its directory.
- Removed the "CNV remains available under Integrations" sentence from the conversations page subtitle and the "Integrations live under the Integrations tab" badge from the admin page.
- Removed `integrations: CapabilityState` from `CapabilityRegistry` and `capabilityRegistry` since nothing consumes it any longer.
- Kept the CNV API client methods (`testCnvToken`, `listCnvCustomers`, etc.) and React Query hooks intact behind a "do not add new UI callers" comment so the backend integration code can be re-enabled later without a rewrite. Backend `cnv-integration` module is untouched.

## 2026-05-11

### Unified lead qualification form

- removed the separate Lead Workbench profile workspace panel and profile save mutation
- moved experience field, desired industry, preferred region, and desired salary into the qualification overlay
- removed frontend API client/hooks/types for the legacy `/leads/:id/profile` endpoint so operator edits now flow through `useUpdateLeadQualificationMutation`

## 2026-05-10

### Lead workbench extraction feedback

- Added explicit background status for `Refresh structured extraction`: starting, running, completed, timeout, and failed.
- Kept the refresh button disabled while extraction is active so operators do not submit duplicate background runs.
- Changed post-trigger polling to fetch both lead/thread state and AI suggestions, then refresh related lead workbench queries when extraction completes or times out.
- Documented that manual AI questions are read-only and separate from saved structured extraction.

## 2026-05-07

### Zalo conversation inbox

- Added frontend API types, client methods, and React Query hooks for CRM interaction threads and messages.
- Added `/conversations` to the admin shell as a backend-backed Zalo OA conversation inbox.
- The page supports thread search/filtering, pagination, lead linkage, extraction status, recent message review, raw webhook payload inspection, and extracted/verified lead data review.
- Kept CNV resource inspection under Integrations as a deprecated read source rather than mixing it into the Zalo OA conversation workflow.

## 2026-04-27

### Order matching criteria visibility

- Added frontend API typing for persisted order `heightMin` and `acceptsReturnees` criteria.
- Updated the order catalog and lead workbench suggested-order cards to display minimum height and returnee acceptance policy.
- Added frontend API client methods and query/mutation hooks for order detail, create, and update endpoints.
- Added an admin-only order create/edit panel to the orders workspace for maintaining matching criteria.
- Added a formal candidate matching mode beside preliminary lead triage in the matching workspace.
- Added application creation from the applications workspace with candidate search, order selection, and status-required field validation.
- Tightened lead workbench order suggestions so no-candidate leads show qualification guidance instead of disabled formal order actions.
- Extracted a shared candidate picker for the applications and matching workspaces.

## 2026-04-21

### CNV resource verification UI

- Added frontend API support for `GET /api/cnv/webhook-admin/customers`.
- Added a CNV customer-read panel to the integrations admin page with refresh state, customer count, top customer rows, and raw payload output.
- Documented the customer-read panel as read-only CNV SSO/API verification, not automatic CRM lead import or matching.
