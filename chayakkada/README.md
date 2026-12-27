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

Nothing is stored. Messages are passed to the table and forgotten.

## Before you open it to strangers

Visitors can mute anyone by tapping their name, messages are limited to 140 characters, and links are never clickable. There is no word filter, reporting or banning yet. Add those before promoting it publicly.
