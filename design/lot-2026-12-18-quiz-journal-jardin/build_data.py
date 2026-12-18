import re, json, sys
kit, out = sys.argv[1], sys.argv[2]
md = open(f"{kit}/02-BANQUE-QUIZ.md", encoding="utf-8").read()

def cells(line):
    return [c.strip() for c in line.strip().strip('|').split('|')]

sections = re.split(r'^### ', md, flags=re.M)[1:]
mode_of = lambda n: 'moi' if n <= 9 else ('toi' if n <= 12 else 'nous')
quizzes = []
for sec in sections:
    head = sec.splitlines()[0]
    m = re.match(r'(UQ\d\d) — (.+)', head)
    if not m: continue
    qid, title = m.group(1), m.group(2).strip()
    n = int(qid[2:]); mode = mode_of(n)
    q = {"id": qid, "version": 1, "mode": mode, "title": title, "questions": []}
    desc = re.search(r'^Description : (.+)$', sec, re.M)
    if desc: q["description"] = desc.group(1).strip()
    sec = sec.split("\n## ")[0]
    rows = [l for l in sec.splitlines() if l.startswith('|')]
    header = cells(rows[0])
    if mode == 'moi':
        codes = header[2:6]
        # tags + pistes
        tagline = re.search(r'^(Tags et pistes de résultat|Tags) : (.+)$', sec, re.M).group(2)
        tags = {}
        for code in codes:
            mm = re.search(code + r' = ([^,;«]+?)(?:,\s*«\s*(.+?)\s*»)?(?=\s*;|\s*$|\.\s|\s+[A-ZÉ])', tagline)
            label = mm.group(1).strip().rstrip('.') if mm else code
            piste = mm.group(2) if mm and mm.group(2) else None
            tags[code] = {"label": label, "piste": piste}
        res = re.search(r'Résultats : (.+?)(?:\.$|$)', sec, re.M) or re.search(r'Pistes : (.+)$', sec, re.M)
        if res:
            ps = re.findall(r'«\s*(.+?)\s*»', res.group(1))
            for code, p in zip(codes, ps):
                if not tags[code]["piste"]: tags[code]["piste"] = p
        note = re.search(r'(Ne pas déduire[^\n]*|Ne présume pas[^\n]*)', sec)
        if note: q["note"] = note.group(1).strip()
        q["tags"] = tags
        for r in rows[2:]:
            c = cells(r)
            q["questions"].append({"id": c[0], "prompt": c[1], "options": [{"code": k, "text": t} for k, t in zip(codes, c[2:6])]})
    elif mode == 'toi':
        for r in rows[2:]:
            c = cells(r)
            q["questions"].append({"id": c[0], "prompt": c[1], "promptGuess": c[2], "options": [{"code": k, "text": t} for k, t in zip("ABCD", c[3:7])]})
    else:
        for r in rows[2:]:
            c = cells(r)
            q["questions"].append({"id": c[0], "prompt": c[1], "options": [{"code": k, "text": t} for k, t in zip("ABCD", c[2:6])]})
    assert len(q["questions"]) == 8, qid
    for x in q["questions"]: assert len(x["options"]) == 4 and all(o["text"] for o in x["options"]), x["id"]
    quizzes.append(q)
assert len(quizzes) == 15

# Cartes d'inspiration IQ
insp = []
part = md.split("## Cartes d'inspiration")[1]
for l in part.splitlines():
    if l.startswith('| IQ'):
        c = cells(l)
        elig = c[5]
        e = 'intention' if 'intention' in elig else 'rotation'
        duo = elig.startswith('à deux')
        insp.append({"id": c[0], "quizId": c[1], "title": c[2], "text": c[3], "duration": c[4], "eligibility": "duo-intention" if duo and e == 'intention' else ("duo" if duo else e), "eligibilityNote": elig})
assert len(insp) == 15
by = {i["quizId"]: i for i in insp}
for q in quizzes:
    q["duration"] = by[q["id"]]["duration"]
    q.setdefault("description", by[q["id"]]["text"])
    q["inspirationId"] = by[q["id"]]["id"]
    q["explicitOnly"] = 'intention' in by[q["id"]]["eligibility"]

json.dump({"version": 1, "locale": "fr-CA", "source": "Kit 18 déc. 2026 — 02-BANQUE-QUIZ.md", "quizzes": quizzes, "inspirations": insp},
          open(f"{out}/decouvertes.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# Journal
jm = open(f"{kit}/03-JOURNAL-PERSONNEL.md", encoding="utf-8").read()
themes = [("quotidien", "Mon quotidien", "Ce que je vis — léger ou quotidien"), ("victoires", "Petites victoires", "Mes petites victoires et mes gratitudes"),
          ("besoins", "Mes besoins", "Mes besoins et mon énergie"), ("recul", "Prendre du recul", "Prendre du recul — sujet sensible, uniquement si choisi"),
          ("moi", "Moi", "Moi, en dehors du couple"), ("lien", "Notre lien", "Mon lien, à ma façon")]
prompts = []
for m in re.finditer(r'^- (J\d\d) — (.+)$', jm, re.M):
    n = int(m.group(1)[1:]); t = themes[(n - 1) // 10]
    prompts.append({"id": m.group(1), "theme": t[0], "text": m.group(2).strip(), **({"sensitive": True} if t[0] == "recul" else {})})
assert len(prompts) == 60
json.dump({"version": 1, "locale": "fr-CA", "themes": [{"id": a, "label": b, "title": c, **({"sensitive": True} if a == "recul" else {})} for a, b, c in themes], "prompts": prompts},
          open(f"{out}/journal-pistes.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

# Jardin
gm = open(f"{kit}/04-JARDIN-COMMUN.md", encoding="utf-8").read()
ideas = []
for l in gm.splitlines():
    m = re.match(r'\| (J[PRT]\d\d) \|', l)
    if not m: continue
    c = cells(l)
    kind = {"JP": "pause", "JR": "reve", "JT": "rituel"}[c[0][:2]]
    it = {"id": c[0], "kind": kind, "title": c[1], "text": c[2]}
    if kind == "pause": it["time"] = c[3]
    ideas.append(it)
assert len(ideas) == 36
json.dump({"version": 1, "locale": "fr-CA", "ideas": ideas}, open(f"{out}/jardin-idees.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print("ok", len(quizzes), sum(len(q["questions"]) for q in quizzes), len(insp), len(prompts), len(ideas))
