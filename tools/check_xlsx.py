"""Ouvre un export .xlsx dans le vrai Excel (COM) et affiche son contenu principal.

Usage :
  $env:XLSX_OUT = "$PWD/tests-out/sample.xlsx"; npx vitest run xlsx   (PowerShell : génère l'échantillon)
  python tools/check_xlsx.py chemin.xlsx
Code de sortie 0 si Excel ouvre le fichier et y trouve les 5 feuilles attendues.
"""
import sys
from pathlib import Path

EXPECTED = ['Opérations', 'Comptes', 'Budgets', 'Objectifs', 'Prêts et emprunts']


def inspect(path):
    import win32com.client
    excel = win32com.client.DispatchEx('Excel.Application')
    excel.Visible = False
    excel.DisplayAlerts = False
    wb = None
    try:
        wb = excel.Workbooks.Open(str(Path(path).resolve()), ReadOnly=True)
        names = [wb.Worksheets(i).Name for i in range(1, wb.Worksheets.Count + 1)]
        print('Feuilles :', ', '.join(names))
        ops = wb.Worksheets(1)
        print('Opérations A2 :', ops.Cells(2, 1).Text, '| C2 :', ops.Cells(2, 3).Value, '| affiché :', ops.Cells(2, 3).Text)
        return names == EXPECTED
    finally:
        if wb is not None:
            wb.Close(SaveChanges=False)
        excel.Quit()


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    ok = inspect(sys.argv[1])
    print('OK' if ok else 'ÉCHEC : feuilles inattendues')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
