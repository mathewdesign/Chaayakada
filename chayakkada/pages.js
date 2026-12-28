/* The information pages. Change the owner details here and every page follows. */
const { MENU, SHOP } = require('./public/cafe.js');
const OWNER = { name: 'Mathew T Varghese', email: 'mathewtvarghese.design@gmail.com', place: 'Bengaluru, Karnataka, India', updated: '28 December 2026' };
const SITE = 'Naalu Minute Chayakkada', mail = `<a href="mailto:${OWNER.email}">${OWNER.email}</a>`;
const time = m => (m % 1 ? Math.floor(m) + '½' : m) + ' minutes';

const PAGES = {
  about: ['About the café', `
<p>${SITE} is a small tea shop on the web, drawn like the roadside chayakkada of Kerala. You type a name, pick a table and talk by text with the people sitting there. Your glass of chaya lasts four minutes. When it is empty, you head out, or order something to stay longer.</p>
<p>There are 30 seats, at tables for two, four and six. When they are full, new guests wait on the bench outside.</p>
<p>The café is for adults, 18 and over. It is a place for ordinary conversation. It is not a dating service, and sexual content is not allowed.</p>
<p>It is run by ${OWNER.name}, an individual based in ${OWNER.place}.</p>`],
  pricing: ['Prices', `
<p>Walking in is free, and your first four minutes are free. Ordering from the menu adds time. Prices are in Indian rupees and are the full amount you pay.</p>
<table><thead><tr><th>Item</th><th>Price</th><th>Adds</th></tr></thead><tbody>${MENU.map(m => `<tr><td>${m.ml}<br>${m.name}</td><td>₹${m.price}</td><td>${time(m.min)}</td></tr>`).join('')}</tbody></table>
<h2>Treating someone</h2><p>You can order for a person at your table. You pay the price once, and the minutes are added for both of you. They have to accept before you are charged.</p>
<h2>What you are buying</h2><p>You are buying extra time in the café. The food and drinks are pictures: nothing is cooked, sent or delivered. A guest can have at most ${SHOP.most / 60000} minutes on the clock at once.</p>`],
  terms: ['Terms and conditions', `
<p>These terms are between you and ${OWNER.name}, who runs ${SITE} ("the café", "we"). By walking in, you agree to them.</p>
<h2>Who can come in</h2><p>You must be 18 or older. If we learn that a guest is under 18, we will show them out.</p>
<h2>How to behave</h2><p>You may not:</p><ul><li>harass, threaten, bully or impersonate anyone</li><li>post hateful, obscene, sexual or illegal content, or anything that harms a child</li><li>share someone else's private details</li><li>advertise, spam or try to get money from guests</li><li>break, overload or work around the café's systems or limits</li></ul>
<h2>What happens if you do</h2><p>Messages with bad words are not delivered. Repeating them, or being reported by several guests, gets you shown out for a time. We may also refuse entry to anyone who breaks these terms. Time you bought is not refunded if you are shown out for breaking them.</p>
<h2>Talking to strangers</h2><p>Guests choose their own names and are not verified. What they say is theirs, not ours. Do not share your phone number, address, passwords, OTPs or bank details, and be careful about meeting anyone. If you are in danger in India, call 112.</p>
<h2>Paid time</h2><p>Orders add minutes to a visit, as shown on the <a href="pricing.html">prices page</a>. Minutes have no cash value and cannot be moved to another visit or person. Refunds are covered on the <a href="refunds.html">refunds page</a>.</p>
<h2>The service</h2><p>We try to keep the café open, but it may be slow, closed for repairs or interrupted. As far as the law allows, our total responsibility to you is limited to what you paid for the visit concerned. Nothing here removes rights that the law gives you as a consumer.</p>
<h2>Changes and law</h2><p>We may update these terms; the date below shows the latest version. The laws of India apply.</p>`],
  refunds: ['Cancellation and refunds', `
<h2>Cancelling an order</h2><p>You can cancel any time before you pay, and nothing is charged. Once you have paid, the minutes are added straight away, so the order cannot be cancelled.</p>
<h2>When you get your money back automatically</h2><ul><li>You had already left the café when the payment reached us, so no minutes could be added.</li><li>You were charged twice for the same order.</li></ul>
<h2>When to write to us</h2><p>Write to ${mail} within 7 days if you paid and the minutes did not appear, or if the café stopped working during time you had bought. Include the payment ID from your Razorpay receipt. We reply within 2 working days, and refund you in full if the fault was ours.</p>
<h2>What is not refunded</h2><ul><li>Minutes that you used, or left behind by leaving early</li><li>Treats, once the other person has accepted and you have paid</li><li>Minutes lost because you were shown out for breaking the <a href="terms.html">terms</a></li></ul>
<h2>How long it takes</h2><p>Refunds go back to the account or card you paid with, usually within 5 to 7 working days of being started. Your bank decides the exact day.</p>`],
  shipping: ['Shipping and delivery', `
<p>Nothing is shipped. The café sells extra time in an online chat room, and the food and drinks on the menu are pictures.</p>
<p>The minutes you buy are added to your visit within seconds of your payment being confirmed. There are no delivery charges.</p>
<p>If you paid and the minutes did not appear, see the <a href="refunds.html">refunds page</a>.</p>`],
  privacy: ['Privacy policy', `
<p>There are no accounts, and we do not ask for your phone number or email to let you in. This page covers what the café handles and why.</p>
<h2>While you are inside</h2><ul><li><strong>The name and look you choose</strong> are shown to other guests.</li><li><strong>Your messages</strong> go to the people at your table, or to one person if you choose to write privately. Private messages go through the same bad-word check, and can be reported. The server does not save them to a database. It holds the chat in memory while the people at your table are still in the café, so that nobody loses it to a phone call, and your own last five messages for about 10 minutes after you leave, so that someone can report them.</li><li><strong>Blocks, bans and report counts</strong> are kept in memory and are lost when the server restarts.</li></ul>
<h2>If someone reports you</h2><p>The name you used, the reason and your last few messages are written to the server's log, so that we can look into it. The log is kept by our hosting company for a limited time.</p>
<h2>On your device</h2><p>Your browser stores your name, your look, the fact that you ticked the 18+ box, and a random code. The code lets blocks and bans last beyond one visit. The chat from your last visit is kept in that browser tab only, until you sit down again or close the tab. Clearing your browser data removes all of it. We use no advertising or tracking cookies.</p>
<h2>Your internet address</h2><p>The server turns your IP address and browser type into a scrambled code, held in memory, to tell guests apart when counting reports.</p>
<h2>Companies that help run the café</h2><ul><li><strong>Render</strong> hosts the server, in Singapore, and handles your connection, including your IP address.</li><li><strong>Razorpay</strong> takes payments. You give your payment details to Razorpay, not to us. We see the payment ID, amount, status and any contact details that you enter there.</li><li><strong>Google Fonts</strong> supplies the lettering, so your browser contacts Google when the page loads.</li></ul>
<p>We do not sell your information. We share it only with these companies, or when the law requires it.</p>
<h2>Your choices</h2><p>You can ask what we hold about you, or ask us to correct or delete it, or take back your consent, by writing to ${mail}. Because there are no accounts, please tell us the name you used and the time of your visit. Payment records are kept for as long as tax law requires.</p>`],
  contact: ['Contact us', `
<p>For help with a payment, a refund or anything else:</p>
<p class="big">${mail}</p>
<p>${OWNER.name}<br>${OWNER.place}</p>
<p>We reply within 2 working days. For payments, include the payment ID from your Razorpay receipt.</p>
<h2>Complaints</h2><p>The Grievance Officer is ${OWNER.name}, at the same email address. Write "Complaint" in the subject, and tell us what happened, the name the person used and the time. We confirm that we have it within 24 hours and settle it within 7 days. Requests to remove harmful content are handled first, within 36 hours.</p>
<h2>In an emergency</h2><p>We cannot send help. In India, call 112. For online fraud, call 1930 or report it at cybercrime.gov.in.</p>`]
};
/* While ordering is free, these versions replace the ones above. */
const FREE = {
  pricing: ['Menu', `
<p>Everything is free right now. Your first four minutes come with a chaya, and ordering from the menu adds time.</p>
<table><thead><tr><th>Item</th><th>Adds</th></tr></thead><tbody>${MENU.map(m => `<tr><td>${m.ml}<br>${m.name}</td><td>${time(m.min)}</td></tr>`).join('')}</tbody></table>
<h2>Treating someone</h2><p>You can order for a person at your table. If they accept, the minutes are added for both of you.</p>
<h2>Limits</h2><p>Each guest can order ${SHOP.freeOrders} times in a visit, and can have at most ${SHOP.most / 60000} minutes on the clock at once, so that people waiting outside get a seat.</p>
<p>The food and drinks are pictures: nothing is cooked, sent or delivered.</p>`],
  terms: [PAGES.terms[0], PAGES.terms[1].replace(/ Time you bought is not refunded[^<]*/, '').replace(/<h2>Paid time<\/h2>.*?<\/p>/s, '<h2>Extra time</h2><p>Ordering from the <a href="pricing.html">menu</a> is free and adds minutes to your visit. Minutes have no cash value.</p>').replace("our total responsibility to you is limited to what you paid for the visit concerned", 'we are not responsible for losses that come from using a free service')],
  privacy: [PAGES.privacy[0], PAGES.privacy[1].replace(/<li><strong>Razorpay<\/strong>.*?<\/li>/s, '').replace(/ Payment records are kept[^<]*/, '')],
  contact: [PAGES.contact[0], PAGES.contact[1].replace('For help with a payment, a refund or anything else:', 'For help with anything:').replace(/ For payments, include[^<]*/, '')]
};
const names = paid => Object.keys(PAGES).filter(p => paid || (p !== 'refunds' && p !== 'shipping'));
const LABEL = { about: 'About', pricing: 'Prices', terms: 'Terms', refunds: 'Refunds', shipping: 'Delivery', privacy: 'Privacy', contact: 'Contact' };
const render = (id, paid) => { const [title, body] = (!paid && FREE[id]) || PAGES[id]; return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>${title} | ${SITE}</title><meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anek+Malayalam:wght@400;600;800&display=swap">
<style>:root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;background:#0d4a4d;color:#f3f7e6;font:17px/1.6 'Anek Malayalam',system-ui,sans-serif}
header{background:#a83a2a;padding:18px 16px}header a.sign{display:block;width:fit-content;max-width:100%;margin:auto;background:#ffd23f;color:#a83a2a;border-radius:6px;padding:8px 22px 6px;font-weight:800;font-size:24px;line-height:1.2;text-align:center;text-decoration:none;box-shadow:inset 0 0 0 3px #ffd23f,inset 0 0 0 5px #a83a2a}header small{display:block;font-size:15px;color:#0d4a4d;font-weight:600}
nav{background:#08363a;display:flex;flex-wrap:wrap;justify-content:center;gap:0 6px;padding:4px 12px}nav a{padding:10px;color:#f3f7e6;text-decoration:none}nav a[aria-current]{color:#ffd23f;font-weight:600;box-shadow:inset 0 -3px #ffd23f}
main{max-width:680px;margin:auto;padding:32px 16px 56px}h1{font-size:clamp(32px,6vw,44px);line-height:1.1;margin:0 0 18px}h2{font-size:21px;line-height:1.25;margin:30px 0 6px}p{margin:0 0 12px}ul{margin:0 0 12px;padding-left:22px}li{margin-bottom:6px}main a{color:#ffd23f;overflow-wrap:anywhere}.big{font-size:clamp(17px,4.6vw,21px);font-weight:600}
table{width:100%;border-collapse:collapse;background:#1d3b35;border:6px solid #7b4a22}th,td{text-align:left;padding:10px 12px;border-bottom:1px dashed #f3f7e640;line-height:1.35}td:nth-child(2){color:#ffd23f;font-weight:800;font-size:20px}
footer{color:#b9d6cb;font-size:15px;margin-top:36px}:focus-visible{outline:3px solid #ffd23f;outline-offset:2px}</style></head>
<body><header><a class="sign" href="./">നാല് മിനിറ്റ് ചായക്കട<small>${SITE}</small></a></header>
<nav aria-label="Pages">${names(paid).map(p => `<a href="${p}.html"${p === id ? ' aria-current="page"' : ''}>${!paid && p === 'pricing' ? 'Menu' : LABEL[p]}</a>`).join('')}</nav>
<main><h1>${title}</h1>${body}<footer>Last updated ${OWNER.updated}. <a href="./">Back to the café</a></footer></main></body></html>`; };
module.exports = { names, render };
