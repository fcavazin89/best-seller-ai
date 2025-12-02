export async function extractTextFromPDF(file: File): Promise<string> {
  try {
    // Import dinâmico do pdfjs-dist
    const pdfjsLib = await import('pdfjs-dist');
    
    // Worker via CDN
    pdfjsLib.GlobalWorkerOptions.workerSrc = 
      'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

    const arrayBuffer = await file.arrayBuffer();
    
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    
    let fullText = '';
    const totalPages = pdf.numPages;
    
    for (let i = 1; i <= totalPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      
      const pageText = textContent.items
        .filter((item: any) => 'str' in item)
        .map((item: any) => item.str)
        .join(' ');
      
      fullText += `--- Página ${i} ---\n${pageText}\n\n`;
    }
    
    return fullText.trim() || 'PDF sem texto extraível (pode ser um PDF de imagens)';
  } catch (error: any) {
    console.error('PDF extraction error:', error);
    throw new Error(`Erro ao processar PDF: ${error.message}`);
  }
}
