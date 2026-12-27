/* Bad-word filter: English, Malayalam script, Manglish and common Hindi abuse.
   isBad(text) -> true when a name or message should be stopped.
   To adjust it, edit the lists below. Words here are matched as whole words, so "class" or
   "Sussex" pass. Everyday words that are only sometimes rude were left out on purpose:
   patti (dog / "about"), poor, poori, sunni, koothu, andi, vedi, kundan, chandi, panni, mula. */
(function (root, make) {
  if (typeof module === 'object' && module.exports) module.exports = make();
  else root.isBad = make();
})(typeof self !== 'undefined' ? self : this, function () {
  // Matched exactly
  const WORDS = `
    fuck fucks fucked fucker fuckers fuckin fucking fuckoff fuk fck fcuk fuq motherfucker motherfuckers motherfucking mofo stfu gtfo
    shit shits shitty bullshit asshole assholes arsehole arse ass dumbass jackass bitch bitches bitchy biatch bastard bastards
    cunt cunts dick dicks dickhead cock cocks cocksucker pussy pussies penis vagina boobs tits titties boner cum cumming jizz blowjob handjob
    dildo horny nudes nude porn porno slut sluts slutty whore whores hoe wank wanker twat prick bollocks rape raped rapist raping
    nigger niggers nigga niggas faggot faggots fag fags tranny retard retards retarded chink paki kike spic kys pedo paedo pedophile
    madarchod madarchot maderchod bhenchod behenchod bhenchot bhosdike bhosdiwale bhosadike chutiya chutiye chutia chut lund lauda lavda loda gaand gandu randi harami bsdk
    myr myre myru myran myranu mairu maire mair mairan mairanu mayir mayiru mayire mayiran mayirau
    kunna kunne kunnaya kunnathala pooru pooril poorimon poorimone poorimole poorimakkal poorimaone puri-mone
    thayoli thaayoli thayoly thaayoly thayyoli tayoli thayolli thaoli thayolikal
    pulayadi pulayadimon pulayadimone pulayaadi pulayaadimone polayadi polayadimone
    koothi koothichi koothichimon koothichimone kuthichi koothichikal koothimone
    punda pundachi pundachimon pundachimone pundamone pundamon pundek
    thevidichi thevidissi thevidishi thevidiya thevidiyan thevdiya thevadichi
    kandaroli kandarolli kandaaroli vedichi kundi kazhuveri
    oomb oombu oombi oombikko oombada umbikko umbada oombiko nayintemone nayintemon naayintemone naayintemon nayinmone
  `.split(/\s+/).filter(Boolean).map(w => w.replace(/-/g, ''));
  // Matched across spaces, after clean-up
  const PHRASES = ['kill yourself', 'kill your self', 'go die ', 'mother fucker', 'send nude', 'suck my', 'son of a bitch',
    'nayinte mon', 'naayinte mon', 'nayinte mol', 'naayinte mol', 'thayoli', 'poori mon', 'poori mol', 'puri mone', 'pulayadi mon', 'pundachi mon', 'koothichi mon', 'poorile'];
  // Malayalam joins endings to words, so these match at the start of a word
  const ML = ['മൈര', 'കുണ്ണ', 'പൂറ', 'തായോളി', 'തായോള', 'പുലയാടി', 'പൊലയാടി', 'കൂത്തിച്ചി', 'കൂതിച്ചി', 'പുണ്ടച്ചി', 'തേവിടിശ്ശി', 'തേവിടിച്ചി', 'തേവടിശ്ശി', 'കണ്ടാരോളി', 'വെടിച്ചി', 'ഊമ്പ', 'കുണ്ടി', 'കഴുവേറി', 'ഫക്ക്'];
  const ML_EXACT = ['പുണ്ട', 'പുണ്ടേ', 'ഷിറ്റ്'];
  const ML_PHRASES = ['നായിന്റെ മോ', 'നായിന്റെമോ', 'നായിന്റെ മക്ക'];

  const CHILLU = { 'ൻ': 'ന്', 'ർ': 'ര്', 'ൽ': 'ല്', 'ൾ': 'ള്', 'ൺ': 'ണ്', 'ൿ': 'ക്' };
  const LEET = { '@': 'a', '4': 'a', '3': 'e', '1': 'i', '!': 'i', '|': 'i', '0': 'o', '5': 's', '$': 's', '7': 't', '+': 't', '8': 'b', '9': 'g' };
  const LOOKALIKE = { 'а': 'a', 'е': 'e', 'і': 'i', 'о': 'o', 'с': 'c', 'р': 'p', 'х': 'x', 'у': 'y', 'к': 'k', 'ѕ': 's', 'т': 't', 'м': 'm', 'ո': 'n', 'ս': 'u' };
  const ml = s => s.replace(/[\u200c\u200d]/g, '').replace(/[ൻർൽൾൺൿ]/g, c => CHILLU[c]);
  const set = new Set(WORDS), MLS = ML.map(ml), MLX = new Set(ML_EXACT.map(ml)), MLP = ML_PHRASES.map(ml);

  // "fuuuck" -> also try "fuuck" and "fuck". Ordinary double letters are kept, so "as" is not "ass".
  const hit = w => w.length > 1 && (set.has(w) || (/(.)\1\1/.test(w) && (set.has(w.replace(/(.)\1{2,}/g, '$1$1')) || set.has(w.replace(/(.)\1{2,}/g, '$1')))) || (w.length > 4 && /(.)\1/.test(w) && !/ss$/.test(w) && set.has(w.replace(/(.)\1+/g, '$1'))));

  return function isBad(text) {
    const s = String(text == null ? '' : text).normalize('NFKC').toLowerCase().replace(/[\u200b\u2060\ufeff\u00ad]/g, '');

    const m = ml(s).replace(/[^\u0d00-\u0d7f]+/g, ' ').trim();
    if (m && (MLP.some(p => (' ' + m).includes(' ' + p)) || m.split(' ').some(w => MLX.has(w) || MLS.some(b => w.startsWith(b))))) return true;

    const latin = s.replace(/[\u0400-\u04ff\u0530-\u058f]/g, c => LOOKALIKE[c] || c).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const tokens = latin.split(/\s+/).filter(Boolean), plain = [];
    for (const t of tokens) {
      const parts = t.split(/[^a-z]+/).filter(Boolean), joined = parts.join('');
      plain.push(...parts);
      if (parts.some(hit)) return true;                                        // word, "word!"
      if (parts.length > 2 && parts.every(p => p.length === 1) && hit(joined)) return true; // f.u.c.k
      if (/[a-z]/.test(t)) {
        const core = t.replace(/^[^a-z0-9@$]+|[^a-z0-9@$]+$/g, '');
        if (/[@$!|+0-9]/.test(core) && core.replace(/[@$!|+0-9]/g, c => LEET[c] || '').split(/[^a-z]+/).some(hit)) return true; // sh1t, @ss
        if (/^[a-z]+[*#_]+[a-z]*$/.test(core) && core.replace(/[^*#_]/g, '').length < 4 && core.length > 3) {                  // f**k
          const re = new RegExp('^' + core.replace(/[*#_]/g, '[a-z]') + '$');
          if (['fuck', 'fucking', 'fucker', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'whore', 'slut', 'nigger', 'nigga', 'asshole', 'myre', 'mairu', 'kunna', 'thayoli', 'punda'].some(w => re.test(w))) return true;
        }
      }
    }
    // letters spaced out: "f u c k"
    const singles = plain.map(p => p.length === 1 ? p : ' ').join('').split(/\s+/);
    if (singles.some(r => r.length > 2 && (hit(r) || WORDS.some(w => w.length > 3 && r.includes(w))))) return true;
    const line = ' ' + plain.join(' ') + ' ';
    return PHRASES.some(p => line.includes(' ' + p));
  };
});
