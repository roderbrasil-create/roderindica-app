// Ficha individual de cada modelo do Engate Rápido Hidráulico, pelo CÓDIGO RODER (o que o cliente cadastra).
// Uma só lista para o link do cliente e para o Catálogo: nunca dois lugares com a mesma verdade.
const P = '/catalogo/engate/';
export const FICHA_ENGATE_POR_CODIGO: Record<string, string> = {
  '6000.7000.0006': `${P}Ficha_Engate_DHG-02_CASE_580N.pdf`,
  '6000.7000.0007': `${P}Ficha_Engate_DHG-02_JCB_3CX.pdf`,
  '6000.7000.0008': `${P}Ficha_Engate_DHG-02_CAT_416.pdf`,
  '6000.7000.0009': `${P}Ficha_Engate_DHG-06_HYUNDAI_140_150.pdf`,
  '6000.7000.0010': `${P}Ficha_Engate_DHG-06_SANY_135_155.pdf`,
  '6000.7000.0011': `${P}Ficha_Engate_DHG-06_VOLVO_140.pdf`,
  '6000.7000.0012': `${P}Ficha_Engate_DHG-06_XCMG_150.pdf`,
  '6000.7000.0013': `${P}Ficha_Engate_DHG-08_XCMG_180_225.pdf`,
  '6000.7000.0014': `${P}Ficha_Engate_DHG-08_CAT_320.pdf`,
  '6000.7000.0015': `${P}Ficha_Engate_DHG-08_HYUNDAI_210_220.pdf`,
  '6000.7000.0016': `${P}Ficha_Engate_DHG-06_KOMATSU_PC130.pdf`,
};
// Nome do modelo quando ele serve em mais de uma máquina (o cadastro antigo só dizia a primeira).
export const NOME_ENGATE_POR_CODIGO: Record<string, string> = {
  '6000.7000.0013': 'DHG-08 | XCMG 180 / 225',
  '6000.7000.0015': 'DHG-08 | HYUNDAI 210/220, KOMATSU PC210/200, SANY 215, VOLVO 220, CASE CX220',
};
