import pathlib,json,os
B=pathlib.Path(r"F:\DineFlow-Review-Packages\PUB04D3_20261222T103942Z-codex\B01");p=B/"CHECKPOINT.json";d=json.loads(p.read_text(encoding="utf-8"))
notes={
54:"One guest given name appears in a design screen whose footer explicitly identifies illustrative data and a disconnected reference. No contact details, credential, token, private URL, financial account identifier or QR.",
59:"Four staff first names appear in a design screen explicitly labeled illustrative completed requests and disconnected reference. No surname, contact detail, credential, token, private URL, financial account identifier or QR.",
63:"Design-only Tables and QR screen shows a bordered placeholder explicitly labeled non-scannable; there is no encoded QR matrix. No contact detail, credential, token, private URL or financial account identifier.",
64:"Four staff first names appear in a permissions design screen whose footer explicitly identifies illustrative data and a disconnected reference. No surname, contact detail, credential, token, private URL, financial account identifier or QR.",
66:"One staff first name appears in a design audit example whose footer explicitly identifies illustrative data and a disconnected reference. No contact detail, credential, token, private URL, financial account identifier or QR."
}
context="apps/api/prisma/seed-data/ramanam/operational-config.json"
for e in d["entries"]:
 i=e["originalIndex"]
 if i in notes:e["redactedObservations"]=notes[i]
 if i==63:e["qrPresence"]="PLACEHOLDER_NOT_SCANNABLE";e["qrStatus"]="NO_SCANNABLE_QR"
 if i in (80,81,85,86,95,96,99,104,105):e["contextEvidenceRefs"]=[context]
temp=p.with_suffix(".json.tmp");temp.write_text(json.dumps(d,indent=2,ensure_ascii=False)+"\n",encoding="utf-8");os.replace(temp,p)
print("clarified",len(notes),"entries; added seed context refs",sum("contextEvidenceRefs" in x for x in d["entries"]))

