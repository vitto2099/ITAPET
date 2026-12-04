import { PetRegistration } from '../types';

/**
 * Exporta a Carteira de Identificação Animal Oficial do ItaPet para PDF em alta resolução
 * com carregamento sob demanda (lazy import) de html2canvas e jsPDF.
 */
export async function exportPetCardToPdf(
  pet: PetRegistration,
  element: HTMLElement
): Promise<boolean> {
  try {
    const [{ default: html2canvas }, { default: jsPDF }] = await Promise.all([
      import('html2canvas'),
      import('jspdf')
    ]);

    const canvas = await html2canvas(element, {
      scale: 2.5,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: element.scrollWidth,
      windowHeight: element.scrollHeight
    });

    const imgData = canvas.toDataURL('image/jpeg', 0.95);

    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: [148, 105]
    });

    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = pdf.internal.pageSize.getHeight();

    pdf.addImage(imgData, 'JPEG', 0, 0, pdfWidth, pdfHeight);

    const safeName = (pet.nomeAnimal || 'pet').replace(/\s+/g, '_');
    const fileName = `ItaPet_Passaporte_${safeName}_${pet.microchip || pet.id}.pdf`;

    const pdfBlob = pdf.output('blob');
    const pdfFile = new File([pdfBlob], fileName, { type: 'application/pdf' });

    if (navigator.canShare && navigator.canShare({ files: [pdfFile] })) {
      await navigator.share({
        files: [pdfFile],
        title: `Carteira Oficial ItaPet - ${pet.nomeAnimal}`,
        text: `Segue a Carteira de Identificação Animal Oficial do ItaPet (Prefeitura de Itaiópolis - SC) de ${pet.nomeAnimal}. Microchip: ${pet.microchip || 'Aguardando implantação'}`
      });
      return true;
    }

    pdf.save(fileName);
    return true;
  } catch (error) {
    console.error('Erro ao gerar PDF da carteirinha:', error);
    return false;
  }
}
