# Naalu Minute Chayakkada

A Kerala tea shop on the web. Enter your name, walk in, sit at a table and talk for four minutes. There are 30 seats. When they are full, new visitors wait on the bench outside and are seated in order.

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

- `filter.js`: the bad-word lists (English, Malayalam, Manglish, common Hindi). Edit the lists to add or remove words. It stays on the server.

Nothing is saved to disk. Blocks, bans and report counts live in the server's memory and are cleared when it restarts or goes to sleep.

## Safety

- **Adults only:** visitors must tick "I am 18 or older" before walking in. This is their word, not proof of age.
- **Bad words:** a message with one is not delivered. Three in an hour and the person is shown out for 10 minutes. Names are checked too.
- **Block:** tap a name. The two people stop hearing each other and are seated apart when another table is free.
- **Report:** tap a name, or use the button outside after a visit. Three different people reporting someone within a day shows them out for 24 hours.
- **Reading reports:** open your host's logs and search for `[REPORT]`. Each line has the name, the reason and the person's last few messages.

The limits are in `RULES` at the top of `public/cafe.js`.

A person can get around a ban by clearing their browser data, because there are no accounts. No filter catches everything, so read the reports.
