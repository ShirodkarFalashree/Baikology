
const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');

const INPUT_DIR = path.join(__dirname, '../src/data/YoungHood');
const OUTPUT_DIR = path.join(__dirname, '../data/younghood/extracted');

async function extractPDF(filePath) {
  const buffer = fs.readFileSync(filePath);
  const parser = new PDFParse({ data: new Uint8Array(buffer) });

  try {
    const result = await parser.getText();

    return {
      text: result.text || '',
      pages: result.total || result.pages?.length || 0,
    };
  } finally {
    await parser.destroy();
  }
}

async function main() {
  if (!fs.existsSync(INPUT_DIR)) {
    throw new Error(`PDF folder not found: ${INPUT_DIR}`);
  }

  fs.mkdirSync(OUTPUT_DIR, { recursive: true });

  const pdfFiles = fs
    .readdirSync(INPUT_DIR)
    .filter((file) => file.toLowerCase().endsWith('.pdf'));

  if (pdfFiles.length === 0) {
    console.log('No PDF files found.');
    return;
  }

  const report = [];

  for (const file of pdfFiles) {
    const filePath = path.join(INPUT_DIR, file);
    const outputName = `${path.parse(file).name}.txt`;
    const outputPath = path.join(OUTPUT_DIR, outputName);

    try {
      console.log(`Extracting: ${file}`);

      const { text, pages } = await extractPDF(filePath);
      const cleanedText = text
        .replace(/\r/g, '\n')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      fs.writeFileSync(outputPath, cleanedText, 'utf8');

      report.push({
        file,
        pages,
        characters: cleanedText.length,
        status: cleanedText.length < 200
          ? 'CHECK - very little extracted text'
          : 'OK',
      });

      console.log(`  Pages: ${pages} | Characters: ${cleanedText.length}`);
    } catch (error) {
      report.push({
        file,
        pages: 0,
        characters: 0,
        status: `FAILED - ${error.message}`,
      });

      console.error(`  Failed: ${error.message}`);
    }
  }

  const reportPath = path.join(OUTPUT_DIR, 'extraction-report.json');

  fs.writeFileSync(
    reportPath,
    JSON.stringify(report, null, 2),
    'utf8'
  );

  console.log('\nExtraction complete.');
  console.log(`Extracted files: ${OUTPUT_DIR}`);
  console.log(`Report: ${reportPath}`);

  console.table(report);
}

main().catch((error) => {
  console.error('Extraction process failed:', error);
  process.exitCode = 1;
});
