/** Порядок имён по алфавиту. Он не зависит от языка интерфейса, поэтому список не перестраивается. */
export const compareNames = new Intl.Collator("en").compare;
