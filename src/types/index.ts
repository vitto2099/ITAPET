export type UserRole = 'citizen' | 'admin';

export type VetVinculo = 'prefeitura' | 'ong' | 'terceirizado';

export type VetApprovalStatus = 'nenhum' | 'pendente' | 'aprovado' | 'rejeitado';

export interface ImageSignature {
  dHash: string;
  aHash: string;
  colorHist: number[];
  dominantTone: string;
  aspectRatio: number;
}

export interface UserProfile {
  uid: string;
  nome: string;
  cpf: string;
  telefone?: string;
  email: string;
  role: UserRole;
  bairro?: string;
  crmv?: string;
  vetVinculo?: VetVinculo;
  vetOrganizacao?: string;
  vetStatus?: VetApprovalStatus;
  fotoPerfil?: string;
  criadoEm?: string;
}

export interface VacinaRegistro {
  id?: string;
  nome: string;
  data: string;
  lote?: string;
  validade?: string;
  fotoUrl?: string | null;
  observacao?: string;
  veterinarioNome?: string;
  crmv?: string;
}

export interface PetRegistration {
  id: string;
  idOriginal?: string;
  nomeAnimal: string;
  especie: string;
  raca: string;
  sexo: string;
  pesoKg?: number;
  porte?: string;
  bairro?: string;
  microchip?: string;
  status: 'pendente' | 'aprovado' | 'concluido' | 'rejeitado';
  origem?: 'relatorio_consolidado_castracao' | 'cadastro_online' | string;
  codigoHistorico?: string;
  userId?: string;
  nomeTutor: string;
  cpfTutor?: string;
  telefoneTutor?: string;
  fotosPet: string[];
  fotoUrl?: string | null;
  fotoAssinatura?: ImageSignature | null;
  carteiraUrl?: string | null;
  vacinas?: VacinaRegistro[];
  castrado?: boolean;
  disponivelAdocao?: boolean;
  desaparecido?: boolean;
  desaparecidoDesde?: string;
  desaparecidoLocal?: string;
  desaparecidoObs?: string;
  senhaAtendimento?: string;
  valorProcedimento?: number;
  dataProcedimento?: string;
  alertaDuplicidadeMicrochip?: boolean;
  motivoRejeicao?: string;
  criadoEm: string;
  atualizadoEm?: string;
}

export type MuralNoticeType = 'perdido' | 'encontrado';
export type MuralModerationStatus = 'pendente' | 'aprovado' | 'rejeitado' | 'resolvido';

export interface MissingPetNotice {
  id: string;
  tipo: MuralNoticeType;
  statusAprovacao: MuralModerationStatus;
  motivoRejeicao?: string;
  aprovadoPor?: string;
  aprovadoPorNome?: string;
  aprovadoEm?: string;
  autorId?: string;
  autorNome: string;
  autorVinculo?: string;
  petId?: string;
  nomeAnimal: string;
  especie: string;
  raca?: string;
  sexo?: string;
  porte?: string;
  corPelagem: string;
  caracteristicas?: string;
  bairro: string;
  localDetalhe: string;
  dataOcorrencia: string;
  telefoneContato: string;
  microchip?: string;
  fotoUrl?: string | null;
  fotosExtras?: string[];
  fotoAssinatura?: ImageSignature | null;
  criadoEm: string;
  atualizadoEm?: string;
}

export interface CastrationRequest {
  id: string;
  petId?: string;
  nomeAnimal: string;
  especie: 'Canino' | 'Felino';
  sexo: 'Fêmea' | 'Macho';
  pesoAprox?: string;
  bairro: string;
  nis?: string;
  prioridadeCadUnico: boolean;
  telefone: string;
  nomeTutor?: string;
  cpfTutor?: string;
  userId?: string;
  status: 'pendente' | 'aprovado' | 'agendado' | 'concluido' | 'rejeitado';
  motivoRejeicao?: string;
  dataAgendamento?: string;
  observacoes?: string;
  criadoEm: string;
  atualizadoEm?: string;
}

export interface MunicipalStats {
  total: number;
  caninos: number;
  felinos: number;
  femeas: number;
  machos: number;
  microchipados: number;
  topBairros: Array<{ bairro: string; total: number }>;
}

export interface AdminPetFilters {
  search?: string;
  nomeAnimal?: string;
  nomeTutor?: string;
  microchip?: string;
  especie?: 'Todos' | 'Canino' | 'Felino';
  origem?: 'Todos' | 'mutirao' | 'online';
  bairro?: string;
  status?: string;
  sexo?: 'Todos' | 'Fêmea' | 'Macho';
  raca?: string;
  porte?: 'Todos' | 'Pequeno' | 'Médio' | 'Grande';
  page?: number;
  pageSize?: number;
}

export interface PaginatedPetsResult {
  items: PetRegistration[];
  totalCount: number;
  metrics: {
    total: number;
    pendentes: number;
    microchipados: number;
    alertas: number;
  };
}
