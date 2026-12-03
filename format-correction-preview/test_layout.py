"""Synthetic DOCX regression; run python -m unittest test_layout."""
import io, zipfile, unittest, struct, zlib
from xml.etree import ElementTree as ET
from layout_engine import correct, W, M, MODES
def chunk(kind, data):
    return struct.pack(">I",len(data))+kind+data+struct.pack(">I",zlib.crc32(kind+data)&0xffffffff)
def triangle_png():
    rows=[]
    for y in range(100):
        rows.append(b"\x00"+bytes(0 if (10<=y<=85 and (abs(x-(60-(y-10)*0.6))<1.5 or abs(x-(60+(y-10)*0.6))<1.5 or y>=84 and 15<=x<=105)) else 255 for x in range(120)))
    return b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",120,100,8,0,0,0,0))+chunk(b"IDAT",zlib.compress(b"".join(rows)))+chunk(b"IEND",b"")
PNG=triangle_png()
def fixture():
    out=io.BytesIO()
    xml=f'<w:document xmlns:w="{W}" xmlns:m="{M}" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body><w:p><w:r><w:t>1. 求 x，答案 7</w:t></w:r><m:oMath><m:f><m:num><m:r><m:t>14</m:t></m:r></m:num><m:den><m:r><m:t>2</m:t></m:r></m:den></m:f></m:oMath></w:p><w:p><w:r><w:t>2. 三角形內角和為180度。</w:t></w:r><w:r><w:drawing><wp:inline><wp:extent cx="1097280" cy="914400"/><wp:docPr id="1" name="Triangle"/><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic><pic:nvPicPr><pic:cNvPr id="0" name="triangle.png"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1097280" cy="914400"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p><w:p><w:r><w:t>（A）180度</w:t></w:r></w:p><w:sectPr/></w:body></w:document>'
    with zipfile.ZipFile(out,"w") as z:
        z.writestr("[Content_Types].xml",'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="png" ContentType="image/png"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
        z.writestr("_rels/.rels",'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
        z.writestr("word/document.xml",xml)
        z.writestr("word/media/test.png",PNG)
        z.writestr("word/_rels/document.xml.rels",'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/test.png"/></Relationships>')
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
                paragraphs = new.findall(".//w:p", ns)
                for paragraph, left, hanging in zip(paragraphs, (420, 420, 720), (420, 420, 300)):
                    props = paragraph.find("w:pPr", ns)
                    self.assertEqual(props.find("w:ind", ns).get(f"{{{W}}}left"), str(left))
                    self.assertEqual(props.find("w:ind", ns).get(f"{{{W}}}hanging"), str(hanging))
                    spacing = props.find("w:spacing", ns)
                    self.assertEqual(spacing.get(f"{{{W}}}line"), "276")
                    self.assertEqual(spacing.get(f"{{{W}}}lineRule"), "auto")
                    paragraph.remove(props)
                self.assertEqual([ET.tostring(p) for p in old.findall(".//w:p",ns)],[ET.tostring(p) for p in new.findall(".//w:p",ns)])
                self.assertIsNotNone(new.find(".//m:f",ns))
                self.assertIsNotNone(new.find(".//w:drawing",ns))
                self.assertEqual(ET.tostring(old.find(".//m:oMath",ns)),ET.tostring(new.find(".//m:oMath",ns)))
                sec=new.find(".//w:sectPr",ns)
                self.assertEqual(sec.find("w:pgSz",ns).get("{"+W+"}w"),str(width))
                self.assertEqual(sec.find("w:pgSz",ns).get("{"+W+"}h"),str(height))
                self.assertEqual(sec.find("w:cols",ns).get("{"+W+"}num"),str(cols))
                self.assertEqual(sec.find("w:cols",ns).get("{"+W+"}sep"),str(int(cols==2)))
if __name__=="__main__": unittest.main()

