const initSqlJs = require("sql.js");
const path = require("path");
const fs = require("fs");

const DB_PATH = path.join(__dirname, "..", "trivia.db");
let db = null;

async function initDatabase() {
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(fs.readFileSync(DB_PATH));
  } else {
    db = new SQL.Database();
  }
  db.run(`CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    question TEXT, reponse1 TEXT, reponse2 TEXT,
    reponse3 TEXT, reponse4 TEXT, bonne_reponse INTEGER
  )`);
  const r = db.exec("SELECT COUNT(*) FROM questions");
  if (r[0].values[0][0] === 0) {
    const qs = [
      ["Capitale de la France ?","Lyon","Marseille","Paris","Bordeaux",3],
      ["Cotes d un hexagone ?","5","6","7","8",2],
      ["Peintre de la Joconde ?","Michel-Ange","Raphael","Donatello","Leonard de Vinci",4],
      ["Planete la plus proche du Soleil ?","Venus","Terre","Mercure","Mars",3],
      ["Annee de la Revolution francaise ?","1776","1789","1799","1815",2],
      ["Plus grand ocean du monde ?","Atlantique","Indien","Arctique","Pacifique",4],
      ["Nombre d os dans le corps humain ?","186","206","226","256",2],
      ["Symbole chimique de l or ?","Or","Go","Au","Ag",3],
      ["Vitesse de la lumiere ?","150000 km/s","200000 km/s","250000 km/s","300000 km/s",4],
      ["Auteur des Miserables ?","Emile Zola","Victor Hugo","Flaubert","Alexandre Dumas",2],
      ["Plus grande superficie ?","Canada","Chine","Etats-Unis","Russie",4],
      ["Joueurs dans une equipe de foot ?","9","10","11","12",3],
      ["Formule de l eau ?","HO","H2O","H3O","H2O2",2],
      ["Plus haut sommet du monde ?","K2","Mont Blanc","Everest","Kilimandjaro",3],
      ["Pays de la Tour de Pise ?","Espagne","Grece","France","Italie",4],
      ["Monnaie du Japon ?","Yuan","Won","Yen","Ringgit",3],
      ["Nombre de continents ?","5","6","7","8",3],
      ["Inventeur du telephone ?","Edison","Tesla","Alexander Graham Bell","Marconi",3],
      ["Capitale de l Australie ?","Sydney","Melbourne","Brisbane","Canberra",4],
      ["Fleuve le plus long du monde ?","Amazone","Mississippi","Nil","Yangtse",3]
    ];
    const s = db.prepare("INSERT INTO questions (question,reponse1,reponse2,reponse3,reponse4,bonne_reponse) VALUES (?,?,?,?,?,?)");
    for (const q of qs) s.run(q);
    s.free();
    fs.writeFileSync(DB_PATH, Buffer.from(db.export()));
    console.log("DB initialisee avec 20 questions.");
  }
  return db;
}

function getRandomQuestions(count) {
  const r = db.exec("SELECT * FROM questions ORDER BY RANDOM() LIMIT " + parseInt(count));
  if (!r.length) return [];
  const cols = r[0].columns;
  return r[0].values.map(row => Object.fromEntries(cols.map((c,i) => [c, row[i]])));
}

module.exports = { initDatabase, getRandomQuestions };
