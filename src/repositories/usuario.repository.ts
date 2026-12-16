import { eq } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { users, type Usuario } from '../db/schema.js';
import { isProAtivo } from '../domain/models.js';

export class UsuarioRepository {
  constructor(private readonly db: Db) {}

  async findByEmail(email: string): Promise<Usuario | undefined> {
    const [u] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return u;
  }

  async findById(id: number): Promise<Usuario | undefined> {
    const [u] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return u;
  }

  async existsByEmail(email: string): Promise<boolean> {
    const [u] = await this.db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    return u !== undefined;
  }

  async create(dados: { nome: string; email: string; senha: string }): Promise<Usuario> {
    const [u] = await this.db
      .insert(users)
      .values({ ...dados, plano: 'Free', dataCriacao: new Date() })
      .returning();
    return u!;
  }

  async ativarPro(id: number, expiraEm: Date): Promise<Usuario> {
    const [u] = await this.db.update(users).set({ plano: 'Pro', dataExpiracaoPlano: expiraEm }).where(eq(users.id, id)).returning();
    return u!;
  }

  async verificarSeEPro(id: number | null | undefined): Promise<boolean> {
    if (id === null || id === undefined) return false;
    const u = await this.findById(id);
    return u ? isProAtivo(u) : false;
  }
}
