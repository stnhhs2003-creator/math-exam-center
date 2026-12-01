"""Synthetic DOCX regression; run python -m unittest test_layout."""
import io, zipfile, unittest, base64
from xml.etree import ElementTree as ET
from layout_engine import correct, W, M, MODES
PNG=base64.b64decode("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jR1sAAAAASUVORK5CYII=")
def fixture():
    out=io.BytesIO()
    xml=f'<w:document xmlns:w="{W}" xmlns:m="{M}"><w:body><w:p><w:r><w:t>1. 求 x，答案 7</w:t></w:r><m:oMath><m:r><m:t>x=7</m:t></m:r></m:oMath></w:p><w:sectPr/></w:body></w:document>'
    with zipfile.ZipFile(out,"w") as z:
        z.writestr("[Content_Types].xml",'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
        z.writestr("_rels/.rels",'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
        z.writestr("word/document.xml",xml)
        z.writestr("word/media/test.png",PNG)
    return out.getvalue()
class LayoutTests(unittest.TestCase):
    def test_modes(self):
        original=fixture()
        for mode,(width,height,cols) in MODES.items():
            with self.subTest(mode=mode), zipfile.ZipFile(io.BytesIO(original)) as a, zipfile.ZipFile(io.BytesIO(correct(original,mode))) as b:
                self.assertEqual(set(a.namelist()),set(b.namelist()))
                for name in a.namelist():
                    if name!="word/document.xml": self.assertEqual(a.read(name),b.read(name))
                old=ET.fromstring(a.read("word/document.xml"))
                new=ET.fromstring(b.read("word/document.xml"))
                ns={"w":W,"m":M}
                self.assertEqual(ET.tostring(old.find(".//w:p",ns)),ET.tostring(new.find(".//w:p",ns)))
                self.assertEqual(ET.tostring(old.find(".//m:oMath",ns)),ET.tostring(new.find(".//m:oMath",ns)))
                sec=new.find(".//w:sectPr",ns)
                self.assertEqual(sec.find("w:pgSz",ns).get("{"+W+"}w"),str(width))
                self.assertEqual(sec.find("w:pgSz",ns).get("{"+W+"}h"),str(height))
                self.assertEqual(sec.find("w:cols",ns).get("{"+W+"}num"),str(cols))
                self.assertEqual(sec.find("w:cols",ns).get("{"+W+"}sep"),str(int(cols==2)))
if __name__=="__main__": unittest.main()
