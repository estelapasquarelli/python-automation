# Panorama GreenPlat

Painel interativo da página Power BI **Panorama 2026**, para compartilhar com o cliente. O acesso é público na URL, com senha conferida só no servidor (`ADMIN_PASSWORD`).

O painel e os dados não ficam em `public/` nem no bundle do navegador: uma rota de servidor importa `data/registros.json` e lê `private/dashboard.html` depois da sessão válida.

## Como rodar

```bash
npm install
export ADMIN_PASSWORD
export PORT=3000
npm run dev
```

Abra `http://127.0.0.1:3000`. Sem `ADMIN_PASSWORD` o login recusa o acesso.

A senha é lida só no servidor, pela variável de ambiente. Ela não fica no código nem na página. No app publicado, defina `ADMIN_PASSWORD` em App Secrets.

## Métricas

Os números seguem o print do Power BI:

- Contagem de **linhas**, não de MTRs distintos.
- **Coletas**: contagem da coluna K (`N° MTR NO SISTEMA INTEGRADO`), por GERADOR.
- **Anexo de CDF**: contagem da coluna BM (`STATUS PRAZO MTR`).
- **Resíduos**, **Acondicionamento**, **Tecnologia de Tratamento**: contagem das linhas de cada categoria.
- Acondicionamento agrupa grafias que só diferem em maiúsculas (`CAÇAMBA ABERTA` + `Caçamba Aberta`).
- Duas linhas de MTR cancelado ficam de fora.
- Filtros **GEROP** e **GERADOR** atualizam todos os gráficos.

Linhas de totais no rodapé da planilha (sem GERADOR) também ficam de fora.

Para regenerar o JSON:

```bash
python3 scripts/extrair.py "/caminho/Base de Dados MTRs e CDFs.xlsx"
```
