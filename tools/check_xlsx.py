"""Ouvre un export .xlsx dans le vrai Excel (COM) et affiche son contenu principal.

Usage :
  python tools/check_xlsx.py              génère l'échantillon de test puis l'ouvre
  python tools/check_xlsx.py chemin.xlsx  ouvre un fichier existant
Code de sortie 0 si Excel ouvre le fichier et y trouve les 5 feuilles attendues.
"""
import base64
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from run_tests import run_page  # noqa: E402
from serve import ROOT  # noqa: E402

EXPECTED = ['Opérations', 'Comptes', 'Budgets', 'Objectifs', 'Prêts et emprunts']


def generate_sample():
    result = run_page('tests/xlsx-sample.html')
    if not result or 'xlsx' not in result:
        raise SystemExit('Échantillon non reçu depuis le navigateur.')
    out = ROOT / 'tests' / 'out'
    out.mkdir(parents=True, exist_ok=True)
    path = out / 'sample.xlsx'
    path.write_bytes(base64.b64decode(result['xlsx']))
    return path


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
        print('Opérations A1..G1 :', [ops.Cells(1, c).Value for c in range(1, 8)])
        print('Opérations A2 :', ops.Cells(2, 1).Text, '| C2 :', ops.Cells(2, 3).Value, '| affiché :', ops.Cells(2, 3).Text)
        print('Lignes utilisées (Opérations) :', ops.UsedRange.Rows.Count)
        return names == EXPECTED
    finally:
        if wb is not None:
            wb.Close(SaveChanges=False)
        excel.Quit()


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else generate_sample()
    print('Fichier :', path)
    ok = inspect(path)
    print('OK' if ok else 'ÉCHEC : feuilles inattendues')
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
