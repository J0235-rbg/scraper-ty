import jwt from 'jsonwebtoken';
import type { Usuario } from '../db/schema.js';

const SETE_DIAS = '7d';

export class JwtService {
  constructor(private readonly secret: string) {}

  gerarToken(u: Pick<Usuario, 'email' | 'plano' | 'nome'>): string {
    return jwt.sign({ plano: u.plano, nome: u.nome }, this.secret, {
      algorithm: 'HS256',
      subject: u.email,
      expiresIn: SETE_DIAS,
    });
  }

  /** Valida assinatura/expiração e devolve o e-mail (subject). Lança se o token for inválido. */
  extrairEmail(token: string): string {
    // O jjwt escolhia HS256/384/512 pelo tamanho da chave; aceitamos as três para tokens já emitidos.
    const payload = jwt.verify(token, this.secret, { algorithms: ['HS256', 'HS384', 'HS512'] });
    if (typeof payload === 'string' || !payload.sub) throw new Error('Token sem subject');
    return payload.sub;
  }
}
