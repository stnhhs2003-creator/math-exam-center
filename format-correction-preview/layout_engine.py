"""Isolated layout-only DOCX prototype. No external dependencies."""
import io, zipfile, re
from xml.dom import minidom
from docx_preflight import inspect_docx
W="http://schemas.openxmlformats.org/wordprocessingml/2006/main"
M="http://schemas.openxmlformats.org/officeDocument/2006/math"
MODES={"A3-double":(16838,23811,2),"A4-single":(11906,16838,1),"A4-double":(11906,16838,2)}
def child(parent, name):
    return next((n for n in parent.childNodes
                 if n.namespaceURI == W and n.localName == name), None)


def format_paragraph(doc, paragraph):
    # Leave text boxes and independently laid-out tables to their own styles.
    if paragraph.parentNode.localName != "body":
        return
    text = "".join(node.firstChild.data for node in paragraph.getElementsByTagNameNS(W, "t")
                   if node.firstChild is not None).lstrip()
    if not text:
        return
    properties = child(paragraph, "pPr")
    if properties is None:
        properties = doc.createElementNS(W, "w:pPr")
        properties.setAttribute("xmlns:w", W)
        paragraph.insertBefore(properties, paragraph.firstChild)

    order = ("pStyle keepNext keepLines pageBreakBefore framePr widowControl numPr "
             "suppressLineNumbers pBdr shd tabs suppressAutoHyphens kinsoku wordWrap "
             "overflowPunct topLinePunct autoSpaceDE autoSpaceDN bidi adjustRightInd snapToGrid "
             "spacing ind contextualSpacing mirrorIndents suppressOverlap jc textDirection "
             "textAlignment textboxTightWrap outlineLvl divId cnfStyle rPr sectPr pPrChange").split()

    def set_property(name, attrs):
        node = child(properties, name)
        if node is None:
            node = doc.createElementNS(W, "w:" + name)
            node.setAttribute("xmlns:w", W)
            following = next((n for n in properties.childNodes
                              if n.namespaceURI == W and n.localName in order
                              and order.index(n.localName) > order.index(name)), None)
            properties.insertBefore(node, following)
        for attr in list(node.attributes.values()):
            if attr.namespaceURI == W:
                node.removeAttributeNode(attr)
        node.setAttribute("xmlns:w", W)
        for key, value in attrs.items():
            node.setAttributeNS(W, "w:" + key, str(value))

    question = re.match(r"^(?:[（(][　 ]*[）)]\s*)?[0-9０-９]{1,3}[.．、)）]", text)
    option = re.match(r"^(?:[（(][A-DＡ-Ｄa-dａ-ｄ][）)]|[A-DＡ-Ｄa-dａ-ｄ][.．、)）])", text)
    after = 40 if option else 80
    set_property("spacing", {"before": 0, "after": after, "line": 276, "lineRule": "auto"})
    if child(properties, "numPr") is None:
        if question:
            set_property("ind", {"left": 420, "hanging": 420})
        elif option:
            set_property("ind", {"left": 720, "hanging": 300})


def correct(data, mode):
    inspect_docx(data)
    width,height,cols=MODES[mode]
    with zipfile.ZipFile(io.BytesIO(data)) as src:
        raw=src.read("word/document.xml")
        doc=minidom.parseString(raw)
        if doc.documentElement.namespaceURI!=W or doc.documentElement.localName!="document":
            raise ValueError("Invalid document root")
        bodies=doc.getElementsByTagNameNS(W,"body")
        sections=doc.getElementsByTagNameNS(W,"sectPr")
        if len(bodies)!=1 or len(sections)!=1 or sections[0].parentNode!=bodies[0]:
            raise ValueError("Only single-section documents supported")
        sec=sections[0]
        if sec.getElementsByTagNameNS(W,"sectPrChange"):
            raise ValueError("Tracked section changes unsupported")
        # Preserve all non-layout nodes and all other ZIP parts.
        order=["headerReference","footerReference","footnotePr","endnotePr","type","pgSz","pgMar","paperSrc","pgBorders","lnNumType","pgNumType","cols","formProt","vAlign","noEndnote","titlePg","textDirection","bidi","rtlGutter","docGrid","printerSettings","sectPrChange"]
        def set_node(name,attrs):
            old=[n for n in sec.childNodes if n.nodeType==n.ELEMENT_NODE and n.namespaceURI==W and n.localName==name]
            if len(old)>1: raise ValueError("Duplicate layout element")
            node=doc.createElementNS(W,"w:"+name)
            node.setAttribute("xmlns:w",W)
            for k,v in attrs.items(): node.setAttributeNS(W,"w:"+k,str(v))
            if old: sec.replaceChild(node,old[0])
            else:
                following=next((n for n in sec.childNodes if n.nodeType==n.ELEMENT_NODE and n.namespaceURI==W and n.localName in order and order.index(n.localName)>order.index(name)),None)
                sec.insertBefore(node,following)
        set_node("pgSz",{"w":width,"h":height,"orient":"portrait"})
        set_node("pgMar",{"top":850,"bottom":850,"left":850,"right":850,"header":400,"footer":400,"gutter":0})
        set_node("cols",{"num":cols,"space":420,"sep":int(cols==2),"equalWidth":1})
        for paragraph in bodies[0].getElementsByTagNameNS(W, "p"):
            format_paragraph(doc, paragraph)
        # Reject oversized drawings rather than resizing or clipping.
        limit=(width-1700-(cols-1)*420)//cols*635
        for e in doc.getElementsByTagNameNS("http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing","extent"):
            if int(e.getAttribute("cx"))>limit: raise ValueError("Drawing exceeds column width")
        out=io.BytesIO()
        with zipfile.ZipFile(out,"w",zipfile.ZIP_DEFLATED) as dst:
            for info in src.infolist():
                dst.writestr(info,doc.toxml(encoding="utf-8") if info.filename=="word/document.xml" else src.read(info))
    result=out.getvalue()
    inspect_docx(result)
    return result

