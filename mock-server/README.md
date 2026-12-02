# Servidor local (frontend + API mock)

Este servidor permite trabalhar na plataforma Kampar · Moçambique (MZ) sem o backend real (Cloudflare Worker),
que está offline e não faz parte do repositório.

## Arrancar

```bash
node mock-server/server.js
```

Depois abre no browser:

- Site: <http://127.0.0.1:8787>
- Painel admin: <http://127.0.0.1:8787/admin/>

Para usar outra porta: `PORT=9000 node mock-server/server.js`

## Contas de demonstração

| Onde | Credenciais |
| --- | --- |
| Site | telefone `841234567`, palavra-passe `12345678` |
| Admin | `admin@kampar.co.mz`, palavra-passe `admin123` |

Também existe `suporte@kampar.co.mz` / `suporte123` (role SUPPORT).

## O que funciona

- Login, registo, recuperação de palavra-passe (código `123456`)
- Dashboard, saldo, extrato, produtos e investimentos
- Compra de investimentos e retirada de rendimento no fim do prazo
- Recarga (pedido fica PENDENTE e aparece no admin)
- Levantamento (debita a carteira e fica PENDENTE)
- Bónus diário (check-in)
- Indicações
- Perfil, dados bancários e alteração de palavra-passe
- Painel admin completo: estatísticas, utilizadores, saldos, bloqueios,
  produtos, recargas, saques, transações, configurações e logs

Todas as ações do admin alteram os dados em memória. Por exemplo: aprovar uma
recarga credita a carteira do utilizador; rejeitar um saque devolve o dinheiro.

## Como o frontend encontra a API

`assets/js/config.js` e as páginas do `admin/` detetam `127.0.0.1`/`localhost`
e usam o mesmo servidor (caminho relativo). Fora desses hosts continuam a usar
o URL de produção `https://kampar-api.sitemz.workers.dev`.

## Notas

- Os dados são **em memória**: reiniciar o servidor repõe o estado inicial.
- As palavras-passe são guardadas em texto simples (só para desenvolvimento).
- Não usar este servidor em produção.
- O encoding (mojibake) das páginas do `admin/` foi corrigido: textos como
  `GestÃ£o` passaram a `Gestão`, `UsuÃ¡rios` a `Usuários`, etc.
