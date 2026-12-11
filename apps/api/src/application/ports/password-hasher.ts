export interface PasswordHasher {
  hash(password: string): Promise<string>;
  verify(hash: string, password: string): Promise<boolean>;
  /**
   * Hash ficticio con los mismos parámetros que los reales: el login lo verifica cuando
   * el usuario no existe o no tiene contraseña, para igualar los tiempos de respuesta.
   */
  dummyHash(): Promise<string>;
}
