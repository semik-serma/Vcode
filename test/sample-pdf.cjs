// Minimal one-page PDF with a filled rectangle and no external assets.
module.exports = function sample() {
  const drawing = "20 20 100 100 re f\n";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 800] /Resources << >> /Contents 4 0 R >>",
    "<< /Length " + drawing.length + " >>\nstream\n" + drawing + "endstream",
  ];
  let pdf = "%PDF-1.4\n";
  const offsets = [];
  for (const [index, object] of objects.entries()) {
    offsets.push(String(pdf.length).padStart(10, "0"));
    pdf += index + 1 + " 0 obj\n" + object + "\nendobj\n";
  }
  const xref = pdf.length;
  pdf += "xref\n0 5\n0000000000 65535 f \n";
  for (const offset of offsets) pdf += offset + " 00000 n \n";
  return (
    pdf + "trailer\n<< /Root 1 0 R /Size 5 >>\nstartxref\n" + xref + "\n%%EOF\n"
  );
};
