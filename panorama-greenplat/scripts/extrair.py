"""Extrai da planilha só as colunas usadas no Panorama 2026.

Coletas vêm da coluna K (N° MTR NO SISTEMA INTEGRADO).
Anexo de CDF vem da coluna BM (STATUS PRAZO MTR).
MTRs cancelados ficam de fora, como no print do Power BI.
Não grava CNPJ, motorista, placa nem outros campos pessoais.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
DEFAULT_XLSX = Path("/cursor/stores/self/uploads/Base de Dados MTRs e CDFs.xlsx")
OUT = ROOT / "data" / "registros.json"

# Excel: A=0 ... K=10 ... BM=64
COL_K = 10  # N° MTR NO SISTEMA INTEGRADO
COL_BM = 64  # STATUS PRAZO MTR


def gerop_label(value) -> str:
    if pd.isna(value):
        return "0"
    text = str(value).strip()
    if text in {"0", "0.0"}:
        return "0"
    return text


def texto(value, fallback: str = "N.I") -> str:
    if pd.isna(value):
        return fallback
    text = str(value).strip()
    return text or fallback


def celula(value) -> str | None:
    if pd.isna(value):
        return None
    text = str(value).strip()
    return text or None


def cancelado(row) -> bool:
    status = str(row.get("STATUS MTR NO S.P") or "")
    rt = str(row.get("RT CANCELADO") or "")
    return "Cancelado" in status or rt == "Sim"


def extrair(xlsx: Path) -> dict:
    df = pd.read_excel(xlsx, sheet_name="Sheet")
    nome_k = df.columns[COL_K]
    nome_bm = df.columns[COL_BM]
    if nome_k != "N° MTR NO SISTEMA INTEGRADO":
        raise SystemExit(f"Coluna K inesperada: {nome_k!r}")
    if nome_bm != "STATUS PRAZO MTR":
        raise SystemExit(f"Coluna BM inesperada: {nome_bm!r}")

    registros = []
    for _, row in df.iterrows():
        gerador = celula(row["GERADOR"])
        k = celula(row.iloc[COL_K])
        bm = celula(row.iloc[COL_BM])
        if gerador is None or k is None or bm is None:
            continue
        if cancelado(row):
            continue
        registros.append(
            {
                "colunaK": k,
                "colunaBM": bm,
                "gerop": gerop_label(row["GEROP"]),
                "gerador": gerador,
                "residuo": texto(row["RESÍDUOS"]),
                "acondicionamento": texto(row["ACONDICIONAMENTO"]),
                "tecnologia": texto(row["TECNOLOGIA DE TRATAMENTO"]),
            }
        )
    return {
        "fonte": xlsx.name,
        "aba": "Sheet",
        "colunaColetas": "K",
        "campoColetas": nome_k,
        "colunaAnexoCdf": "BM",
        "campoAnexoCdf": nome_bm,
        "linhas": len(registros),
        "registros": registros,
    }


def main() -> None:
    xlsx = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_XLSX
    payload = extrair(xlsx)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(
        f"gravou {OUT} com {payload['linhas']} linhas; "
        "coletas = coluna K; anexo de CDF = coluna BM; cancelados excluídos"
    )


if __name__ == "__main__":
    main()
