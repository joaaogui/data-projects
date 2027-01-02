# Backlog & Melhorias — Housing

Lista do que ficou pendente e das melhorias recomendadas após o ciclo de otimizações e diagnósticos (`scrape-diag-v1` → `v4`, snapshot `#57`, e `origin/main` em `5e97507`).

> **Regra do repositório:** o código-fonte e a execução do scraper ficam exclusivamente na Avell. Este arquivo registra apenas decisões, métricas e próximos passos.

---

## 1. Pendências operacionais / Git

- [ ] **Push da branch `ci-speedups` (workflows do GitHub Actions):** a branch `ci-speedups` (`63bba47`, na Avell) otimiza 3 arquivos em `.github/workflows/*.yml`, mas o push foi bloqueado porque o token do `gh` no Mac não tem o escopo `workflow`. Para destravar:
  ```bash
  gh auth refresh -s workflow
  ```
  e depois empurrar a branch via Avell.
- [ ] **`turbo` fixado em `2.11.8`:** mantido em `pnpm-workspace.yaml` porque a versão `2.11.18` foi bloqueada pelo Santa no Mac. Reavaliar quando a versão mais nova estiver liberada.
- [ ] **Pasta local não rastreada `vistoria_files/`:** decidir se deve permanecer fora do Git ou ir para `.gitignore`.

---

## 2. Scraper (executado apenas na Avell)

Última execução completa de BH (`scrape-diag-v4`): **`70/70`**, **`1h10m`**, **`0` erros fatais**, **`0` reativações ping-pong**, **`1.805` ativos em BH**.

### Melhorias de maior impacto
- [ ] **Imovelweb parando na página 5 (`312 / 1.055 = 29.6%`):**
  - Após a correção do padrão `-pagina-N.html`, a coleta subiu **3,5×** (`90 → 312`, `+46` novos, `265/265` ok).
  - Porém as 3 buscas pararam exatamente na **página 5** com `stop=api_error` (`no listStore found`), sinal de challenge/rate-limit leve após 5 páginas seguidas.
  - **Próximo passo:** testar aumento de intervalo entre páginas (ex.: `1.5s–3s`), recarregar/rotacionar o `BrowserContext` a cada 4 páginas ou pausar antes de continuar.
- [ ] **VivaReal ainda com `429` (`68` hits, `568/840` detalhes ok, `16 min`):**
  - O circuit breaker reduziu o tempo de `42 min → 16 min` e os `429` de `1.065 → 68`, mas ~`272` detalhes ainda ficaram para trás.
  - **Próximo passo:** aproveitar o endpoint batch `glue-api` (até 30 IDs por request, já existente em `src/imoveis/zap-glue-batch.ts`) para buscar detalhes/status sem abrir uma aba por anúncio, ou aumentar o espaçamento no VivaReal.
- [ ] **Cache negativo para `/indisponivel/` no QuintoAndar (`517/847` falhas em `v4`):**
  - `100%` das falhas de detalhe do QuintoAndar em `v4` foram `unavailable_redirect` (anúncios já mortos que ainda aparecem no índice da API `v3/search/list`).
  - **Próximo passo:** persistir um cache temporário (ex.: TTL de 7 dias) de IDs que retornaram `/indisponivel/` ou `http_404` para pulá-los nas próximas rodadas (economia estimada: **10–15 min** por run).
- [ ] **Investigar 3 buscas que retornaram `0` resultados:**
  - `zapimoveis | Santo Agostinho, Belo Horizonte, Minas Gerais` (`0/?`, `3.3s`)
  - `quintoandar | Funcionarios Belo Horizonte MG` (oscila entre `0/15` e `15/15`)
  - `quintoandar | Gutierrez, BH` (`0` em `v3`)
  - **Próximo passo:** conferir slugs/filtros e adicionar **1 retry automático** quando uma busca normalmente povoada retornar `0`.
- [ ] **Revisar bairros filtrados em `push-to-portal.ts`:**
  - Em auditoria anterior, `push-to-portal.ts` descartou `~698` registros por bairro não mapeado (ex.: `Vila da Serra`, `Estoril`, `Lourdes`, `Savassi`, `Palmeiras`, `Castelo`, `Nova Suíça`, `Centro`, `Funcionários` em variações/aliases). Revisar a normalização de nomes de bairro e `KNOWN_NEIGHBORHOODS_BY_CITY`.
- [ ] **Monitorar buscas com `verify` truncado (`vCap`):**
  - Caiu de `4` (`v3`) para `2` (`v4`: `1` Zap + `1` QuintoAndar) após subir o teto para `75`. Avaliar `100` se continuarem truncando.
- [ ] **Qualidade dos dados (campos ausentes em ativos de BH):**
  - `floor` (~`40%` ausente) e `furnished` (~`46%` ausente) seguem sendo os maiores pontos de incerteza; `iptu` (~`6%`) e `condoFee` (~`1.7%`).

---

## 3. Portal (`apps/housing`)

### Alinhamento do `WeightsPanel` com a nova pontuação por `R$/m²`
- [ ] **Atualizar sliders de orçamento no `WeightsPanel`:**
  - `budgetPoints` agora usa a curva contínua de **`R$/m²`** (`≤ R$ 60/m²` → `+12`, `R$ 85/m²` → `0`, `≥ R$ 115/m²` → `-12`), mantendo `budgetHardCap` (`R$ 6.500`) apenas como barreira de elegibilidade.
  - Os sliders **`Teto ideal (all-in)`** e **`Teto máximo tolerado`** ainda aparecem na UI, mas deixaram de afetar `budgetPoints`.
  - **Sugestão:** substituir esses dois sliders por controles dos pontos da curva de `R$/m²` (ex.: *`R$/m² ótimo`*, *`R$/m² neutro`*, *`R$/m² caro`*) + **`Peso do R$/m²`**, deixando claro que **`Teto rígido`** (`budgetHardCap`) é apenas corte de elegibilidade.
- [ ] **Revisar textos/justificativas antigas de orçamento em `scoring-engine.ts`:**
  - Trechos textuais de drawback (como `"pacote mensal acima da faixa ideal"` e `"consome a faixa de tolerância"`) ainda olham para `budgetIdeal` / `budgetMax`. Alinhar com a leitura de `R$/m²`.

### Aba `Métricas` (experimental)
- [ ] **Ordenação por nota do bairro no ranking** (`Maior nota`, usando `dynamicScore`).
- [ ] **Filtro de amostra mínima** (ex.: ocultar bairros com `n < 3` anúncios para não distorcer a média e o `R$/m²`).
- [ ] **Visão de `R$/m²` nas barras comparativas** (hoje a barra representa apenas `avgMonthly`).
- [ ] **Mediana ao lado da média** nas linhas principais (evita distorção por outliers).

### Foco total em BH & UX
- [ ] **Enxugar ainda mais referências a outras cidades:** os dados de RJ/CP/SP/BSB seguem preservados no banco, mas dá para esconder filtros/seções secundárias de outras praças onde não forem necessários.
- [ ] **Indicador visual de confiança de dados nos cards** quando `floor` ou `furnished` estiverem ausentes/não confirmados.
- [ ] **Sliders separados para sub-métricas de `Vida urbana`:** hoje os 9 critérios do bairro ficam agregados em um único peso (`urbanBreathingWeight`); avaliar expor ao menos 2–3 grupos (ex.: *Arborização & Parques*, *Comércio & Gastronomia*, *Sossegado / Baixa densidade*).

### Testes e manutenção
- [ ] Envolver a atualização assíncrona em `PropertyCard — neighbourhood research strip` com `act(...)` para eliminar o aviso no console do Vitest.
- [ ] Resolver o warning de `<img>` em `apps/housing/src/components/portal/property-card.tsx` (ou documentar exceção intencional para URLs externas variadas).
- [ ] Avaliar `isolate: false` no Vitest em `apps/housing` (o próprio runner estima ~`1.7s` a menos de startup nos 50 workers).
