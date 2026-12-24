// Works out what a guest's text reply means.
const YES = /^(yes|y|yep|yeah|yup|confirm|confirmed|ok|okay|sure)\b/;
const NO = /^(no|nope|nah)\b(?! (problem|worries))|\b(cancel|cancelled|leaving|can't(?! wait)|cannot|won't|not coming|no longer|never ?mind|(we|i|already|just) left)\b/;

// Returns 'yes', 'no', or null when it's unclear (e.g. "thanks!").
const classifyReply = (text) => {
    const t = text.trim().toLowerCase().replace(/’/g, "'");
    if (NO.test(t)) return 'no';
    if (YES.test(t)) return 'yes';
    return null;
};

// A guest can text more than once; replies are stored one per line.
// The latest clear yes/no wins, so "YES" then "thanks!" stays confirmed.
const isConfirmed = (customerReply) => {
    const answers = (customerReply || '').split('\n').map(classifyReply).filter(Boolean);
    return answers.at(-1) === 'yes';
};

module.exports = { classifyReply, isConfirmed };
