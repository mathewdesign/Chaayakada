# Naalu Minute Chayakkada

A Kerala tea shop on the web. Enter your name, walk in, pick a table for two, four or six, and talk for four minutes. There are 30 seats. When they are full, new visitors wait on the bench outside and are seated in order.

## Run it on your computer

Needs Node.js 18 or newer.

    npm install
    npm start

Open http://localhost:3000 in two browser windows and talk to yourself.

To test quickly with short visits: `STAY_SECONDS=30 npm start`

## Put it online

It needs a host that keeps a Node server running, because visitors stay connected (WebSockets). Render, Railway and Fly.io all work. Netlify's static hosting does not.

1. Put this folder in a GitHub repository.
2. Create a new Web Service from it.
3. Build command: `npm install`. Start command: `npm start`.

Run exactly one instance. The seats live in that server's memory, so two instances would be two separate cafés, and a restart empties the café.

## Files

- `public/cafe.js`: the rules (seats, queue, four-minute timer, who hears what)
- `public/index.html`: everything visitors see
- `server.js`: connects the two
- `pages.js`: the about, prices, terms, refunds, delivery, privacy and contact pages. Your name and email are at the top.
- `pay.js`: Razorpay payments and refunds

- `filter.js`: the bad-word lists (English, Malayalam, Manglish, common Hindi). Edit the lists to add or remove words. It stays on the server.

Nothing is saved to disk. Blocks, bans and report counts live in the server's memory and are cleared when it restarts or goes to sleep.

## Tables

`TABLES` at the top of `public/cafe.js` lists the chairs at each table. Changing it also means changing the positions in `T` in `public/index.html`.

## Phone calls and lost connections

When someone's phone rings or their signal drops, the seat is kept and the clock is paused for up to 5 minutes per visit. The chat, with anything said meanwhile, comes back with them. If people are waiting outside, a lost connection keeps its seat for 1 minute only. The limits are in `AWAY` in `public/cafe.js`.

## Private messages

With two or more others at the table, a guest can choose one person to write to. Nobody else at the table gets the message. If that person leaves, the message is not sent at all. The bad-word check and reports cover private messages too, marked `(private)` in the log.

## Selling time

The menu, prices and minutes are in `MENU` in `public/cafe.js`; the limits are in `SHOP` just below it.

- Order for yourself, or treat someone at your table. A treat costs the same and adds the minutes to both people. The other person must accept first, and one "no thanks" stops further offers from that person.
- A glass can hold at most 20 minutes, so people waiting outside still get in.
- The seat is kept for up to 3 minutes while someone pays, even if their phone switches to a UPI app.
- Every payment either adds time or is refunded automatically.

Right now ordering is **free**: with no Razorpay keys set, guests order without paying and still get the minutes, up to `freeOrders` (3) times a visit. The pages then leave out prices and refunds.

To charge for orders later: In your host's **Environment** settings add:

| Name | Value |
| --- | --- |
| `RAZORPAY_KEY_ID` | From Razorpay, Account & Settings, API keys. Start with the test key. |
| `RAZORPAY_KEY_SECRET` | Shown once with the key |
| `RAZORPAY_WEBHOOK_SECRET` | A long random password you make up |

In Razorpay add a webhook to `https://YOUR-ADDRESS/razorpay` for the event `payment.captured`, with the same webhook secret. Never put these keys in GitHub.

Logs to watch: `[PAID]`, `[REFUNDED]` and `[PAYMENT NEEDS A LOOK]` (handle that one by hand in Razorpay).

## Security

- Browsers are told to run only this site's own scripts and never to show it inside another site.
- One internet connection can hold 10 places (`perNetwork` in `public/cafe.js`) and 40 open connections (`LIMIT` in `server.js`).
- Visitor addresses are used only as scrambled codes in memory, never stored.
- Keep passwords and keys in the host's Environment settings, never in these files.
- Look for `[ERROR]` in the logs now and then, and run `npm audit` every month or two.

## Safety

- **Adults only:** visitors must tick "I am 18 or older" before walking in. This is their word, not proof of age.
- **Bad words:** a message with one is not delivered. Three in an hour and the person is shown out for 10 minutes. Names are checked too.
- **Block:** tap a name. The two people stop hearing each other and are seated apart when another table is free.
- **Report:** tap a name, or use the button outside after a visit. Three different people reporting someone within a day shows them out for 24 hours.
- **Reading reports:** open your host's logs and search for `[REPORT]`. Each line has the name, the reason and the person's last few messages.

The limits are in `RULES` at the top of `public/cafe.js`.

A person can get around a ban by clearing their browser data, because there are no accounts. No filter catches everything, so read the reports.
