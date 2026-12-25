import { MercadoPagoConfig, Payment, Preference } from 'mercadopago';
import type { Usuario } from '../db/schema.js';
import type { Logger } from '../lib/logger.js';

export interface PagamentoMP {
  status?: string;
  external_reference?: string;
}

/** Contrato usado pelo restante do app (facilita trocar por um mock nos testes). */
export interface PaymentGateway {
  criarLinkCheckout(usuario: Pick<Usuario, 'nome' | 'email'>): Promise<string>;
  consultarPagamento(paymentId: number): Promise<PagamentoMP>;
}

export interface MercadoPagoOptions {
  accessToken: string;
  backendUrl: string;
  frontendUrl: string;
  precoPlanoPro: number;
}

export class MercadoPagoService implements PaymentGateway {
  private readonly client: MercadoPagoConfig;

  constructor(
    private readonly opts: MercadoPagoOptions,
    private readonly log: Pick<Logger, 'error'>,
  ) {
    this.client = new MercadoPagoConfig({ accessToken: opts.accessToken });
  }

  /** Gera o link de checkout amarrando o e-mail do usuário no external_reference. */
  async criarLinkCheckout(usuario: Pick<Usuario, 'nome' | 'email'>): Promise<string> {
    const { frontendUrl, backendUrl, precoPlanoPro, accessToken } = this.opts;
    const front = frontendUrl.replace(/\/$/, '');
    const back = backendUrl.replace(/\/$/, '');

    try {
      const preference = await new Preference(this.client).create({
        body: {
          items: [
            {
              id: 'ALPHA-PRO-30D',
              title: 'AlphaScreen B3 - Assinatura Pro (30 dias)',
              description: 'Acesso ilimitado as estratégias de investimento e análises avançadas.',
              quantity: 1,
              currency_id: 'BRL',
              unit_price: precoPlanoPro,
            },
          ],
          payer: { name: usuario.nome, email: usuario.email },
          back_urls: {
            success: `${front}/radar?pagamento=sucesso`,
            pending: `${front}/radar?pagamento=pendente`,
            failure: `${front}/radar?pagamento=erro`,
          },
          auto_return: 'approved',
          // Identifica qual usuário da base fez a compra (o webhook usa isso)
          external_reference: usuario.email,
          // URL que o Mercado Pago chama quando o PIX/cartão for pago
          notification_url: `${back}/api/webhooks/mercadopago`,
        },
      });

      if (accessToken.startsWith('TEST-') && preference.sandbox_init_point) return preference.sandbox_init_point;
      if (!preference.init_point) throw new Error('Mercado Pago não retornou init_point');
      return preference.init_point;
    } catch (e) {
      this.log.error({ err: e }, 'Erro detalhado na API Mercado Pago');
      throw e;
    }
  }

  /** Fonte da verdade: consulta o pagamento direto na API do Mercado Pago. */
  consultarPagamento(paymentId: number): Promise<PagamentoMP> {
    return new Payment(this.client).get({ id: paymentId });
  }
}
