export const ROLES = [
  "administrador",
  "operador",
  "separacao",
  "financeiro",
  "visualizacao",
] as const;

export const ROLE_LABELS: Record<string, string> = {
  administrador: "Administrador",
  operador: "Operador",
  separacao: "Separação",
  financeiro: "Financeiro",
  visualizacao: "Visualização",
};
