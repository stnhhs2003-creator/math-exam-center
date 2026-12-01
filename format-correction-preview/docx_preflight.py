"""Conservative local DOCX preflight, no third-party dependencies.
Prototype only: acceptance is not a malware-free guarantee.
"""
import io, zipfile, re, stat
from xml.etree import ElementTree as ET

def inspect_docx(data):
    if len(data)>20*1024*1024:
        raise ValueError("File too large")
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        entries=z.infolist()
        if len(entries)>1000 or sum(i.file_size for i in entries)>64*1024*1024:
            raise ValueError("Archive limits")
        seen=set()
        for i in entries:
            n=i.filename.lower()
            if n in seen or n.startswith("/") or "\\" in n or ":" in n or ".." in n.split("/") or i.flag_bits & 1 or stat.S_ISLNK(i.external_attr >> 16):
                raise ValueError("Unsafe archive entry")
            seen.add(n)
            if i.file_size>16*1024*1024 or i.file_size>200*max(i.compress_size,1):
                raise ValueError("Expansion limits")
            if any(x in n for x in ("vbaproject","activex","embeddings/","customui/","altchunk")) or n.endswith((".bin",".exe",".dll",".js",".svg",".wmf",".emf")):
                raise ValueError("Unsupported active or embedded content")
        if not {"[content_types].xml","word/document.xml","_rels/.rels"} <= seen:
            raise ValueError("Not a DOCX")
        for i in entries:
            if i.is_dir(): continue
            n=i.filename.lower()
            if n.endswith((".xml",".rels")):
                raw=z.read(i)
                if b"\x00" in raw or re.search(br"<!\s*(DOCTYPE|ENTITY)",raw,re.I):
                    raise ValueError("Unsupported XML encoding or declaration")
                root=ET.fromstring(raw)
                for e in root.iter():
                    tag=e.tag.split("}")[-1].lower()
                    if tag in ("altchunk","object","oleobject","fldsimple","instrtext","control","attachedtemplate","fldchar"):
                        raise ValueError("Unsupported active content or field")
                    if tag=="relationship" and (e.get("TargetMode","").lower()=="external" or re.match(r"^[a-zA-Z][a-zA-Z0-9+.-]*:",e.get("Target","")) or e.get("Target","").startswith("//")):
                        raise ValueError("External relationship")
                    if "macroenabled" in e.get("ContentType","").lower():
                        raise ValueError("Macro-enabled document")
            elif not n.startswith("word/media/") or not n.endswith((".png",".jpg",".jpeg",".gif")):
                raise ValueError("Unsupported package part")
            else:
                raw=z.read(i)
                if not (raw.startswith(b"\x89PNG\r\n\x1a\n") if n.endswith(".png") else raw.startswith(b"\xff\xd8\xff") if n.endswith((".jpg",".jpeg")) else raw.startswith((b"GIF87a",b"GIF89a"))):
                    raise ValueError("Invalid image signature")
    return {"status":"preflight-only","entries":len(entries)}

if __name__=="__main__":
    import unittest
    def fixture(extra=None, doc=b"<document/>"):
        out=io.BytesIO()
        with zipfile.ZipFile(out,"w") as z:
            z.writestr("[Content_Types].xml","<Types/>")
            z.writestr("_rels/.rels","<Relationships/>")
            z.writestr("word/document.xml",doc)
            for k,v in (extra or {}).items(): z.writestr(k,v)
        return out.getvalue()
    class Tests(unittest.TestCase):
        def test_basic(self): self.assertEqual(inspect_docx(fixture())["status"],"preflight-only")
        def test_reject(self):
            for extra in [{"../bad.xml":"<x/>"},{"word/vbaProject.bin":b"x"},{"word/embeddings/x.xml":"<x/>"},{"word/_rels/document.xml.rels":'<Relationships><Relationship TargetMode="External" Target="https://example.com"/></Relationships>'},{"word/media/x.png":b"fake"},{"word/x.xml":"<!DOCTYPE x><x/>"}]:
                with self.subTest(extra=extra), self.assertRaises(ValueError): inspect_docx(fixture(extra))
        def test_field(self):
            with self.assertRaises(ValueError): inspect_docx(fixture(doc=b"<document><instrText>DDE</instrText></document>"))
    unittest.main()
