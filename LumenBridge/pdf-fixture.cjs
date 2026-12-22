function pdfFile(text){
 const stream='BT /F1 12 Tf 20 50 Td ('+text+') Tj ET'
 const objects=[
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 500 200] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  '<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream'
 ]
 let pdf='%PDF-1.4\n'
 const offsets=objects.map((object,i)=>{
  const offset=pdf.length
  pdf+=(i+1)+' 0 obj\n'+object+'\nendobj\n'
  return offset
 })
 pdf+='xref\n0 6\n0000000000 65535 f \n'+offsets.map(x=>String(x).padStart(10,'0')+' 00000 n \n').join('')+
  'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF'
 return new File([pdf],'sample.pdf',{type:'application/pdf'})
}

module.exports=pdfFile
