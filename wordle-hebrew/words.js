const TOPICS = {
  "בעלי חיים": [
    "כלב", "חתול", "סוס", "פרה", "כבשה", "ארנב", "נחש", "צפור", "דגים",
    "זאב", "דוב", "אריה", "נמר", "קוף", "פיל", "ג'ירף", "זברה", "תוכי",
    "צב", "חזיר", "עז", "תרנגול", "ברווז", "יונה", "עכבר", "שפן",
    "דולפין", "כרישה", "לוויתן", "עיט"
  ],
  "אוכל": [
    "לחם", "גבינה", "עוגה", "פרי", "ירק", "בשר", "דגים", "סלט", "מרק",
    "פיצה", "בורגר", "שוקו", "גלידה", "ממתק", "סוכר", "מלח", "פלפל",
    "עגבניה", "מלפפון", "גזר", "בצל", "שום", "תפוח", "בננה", "ענב",
    "אבטיח", "מנגו", "תות", "דבש", "חלב"
  ],
  "צבעים": [
    "אדום", "כחול", "ירוק", "צהוב", "כתום", "סגול", "לבן", "שחור",
    "חום", "ורוד", "תכלת", "זהב", "כסף", "טורקיז", "אפור", "בז'",
    "שמנת", "זית", "חרדל", "אוכרה"
  ],
  "בית ספר": [
    "ספר", "עיפרון", "מחברת", "סרגל", "מחק", "תיק", "כיסא", "שולחן",
    "לוח", "גיר", "מדפסת", "מחשב", "מצלמה", "מספריים", "דבק", "צבע",
    "מקלדת", "עכבר", "מורה", "תלמיד"
  ],
  "ספורט": [
    "כדור", "ריצה", "שחייה", "אופניים", "טניס", "כדורגל", "כדורסל",
    "גלישה", "אגרוף", "היאבקות", "קפיצה", "יוגה", "ריצה", "שחייה",
    "רכיבה", "טיפוס", "סקייטבורד", "גולש"
  ],
  "טבע": [
    "עץ", "פרח", "עשב", "אדמה", "אבן", "מים", "אש", "רוח", "שמש",
    "ירח", "כוכב", "ענן", "גשם", "שלג", "ברק", "הר", "נהר", "ים",
    "יער", "מדבר", "אגם", "מפל", "חוף", "אי"
  ],
  "משפחה": [
    "אבא", "אמא", "אח", "אחות", "סבא", "סבתא", "דוד", "דודה",
    "בן", "בת", "נכד", "נכדה", "אחיין", "אחיינית", "חתן", "כלה"
  ]
};

function normalizeHebrew(str) {
  const sofiotMap = { 'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ' };
  return str.split('').map(c => sofiotMap[c] || c).join('');
}

function getRandomWord(topic) {
  const words = TOPICS[topic];
  if (!words) return null;
  return words[Math.floor(Math.random() * words.length)];
}

function checkGuess(guess, answer) {
  const normalGuess = normalizeHebrew(guess);
  const normalAnswer = normalizeHebrew(answer);
  const result = Array(normalGuess.length).fill('absent');
  const answerLetters = normalAnswer.split('');
  const guessLetters = normalGuess.split('');
  const used = Array(normalAnswer.length).fill(false);

  // First pass: correct positions
  for (let i = 0; i < guessLetters.length; i++) {
    if (guessLetters[i] === answerLetters[i]) {
      result[i] = 'correct';
      used[i] = true;
    }
  }

  // Second pass: present but wrong position
  for (let i = 0; i < guessLetters.length; i++) {
    if (result[i] === 'correct') continue;
    for (let j = 0; j < answerLetters.length; j++) {
      if (!used[j] && guessLetters[i] === answerLetters[j]) {
        result[i] = 'present';
        used[j] = true;
        break;
      }
    }
  }

  return result;
}

module.exports = { TOPICS, getRandomWord, checkGuess, normalizeHebrew };
