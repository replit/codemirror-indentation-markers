import ist from 'ist';
import { EditorState } from '@codemirror/state';
import { DecorationSet, EditorView, ViewPlugin } from '@codemirror/view';
import { indentationMarkers, IndentationMarkerConfiguration } from '@replit/codemirror-indentation-markers';

function getLineMarkerStyles(doc: string, cursorLine: number, config: IndentationMarkerConfiguration) {
  const extensions = indentationMarkers(config);
  const plugin = extensions[2] as ViewPlugin<{ decorations: DecorationSet }>;
  const tempState = EditorState.create({ doc });
  const anchor = tempState.doc.line(cursorLine).from;
  const state = EditorState.create({
    doc,
    selection: { anchor },
    extensions,
  });

  const view = {
    state,
    visibleRanges: [{ from: 0, to: state.doc.length }],
  } as unknown as EditorView;

  const instance = plugin.create(view);
  const styles = new Map<number, string>();
  const iter = instance.decorations.iter();
  while (iter.value) {
    const lineNo = state.doc.lineAt(iter.from).number;
    const style = iter.value.spec.attributes?.style ?? '';
    styles.set(lineNo, style);
    iter.next();
  }
  return styles;
}

const xmlDoc = [
  '<root>',
  '  <sibling />',
  '  <parent>',
  '    <child>',
  '      <leaf />',
  '    </child>',
  '  </parent>',
  '</root>',
].join('\n');

describe('hideFirstIndent', () => {
  it('omits the first indentation marker when it is the active block', () => {
    // Cursor on line 1 ("<root>", level 0) activates the level-1 block (lines 2..7, active = 1).
    const styles = getLineMarkerStyles(xmlDoc, 1, {
      hideFirstIndent: true,
      highlightActiveBlock: true,
      markerType: 'fullScope',
      thickness: 1,
      activeThickness: 2,
    });

    // Level-1 lines have only the first indent (active = 1) -> no markers should be rendered.
    ist(styles.has(2), false);
    ist(styles.has(3), false);
    ist(styles.has(7), false);

    // Line 4 ("    <child>") has level 2 and active 1 -> only the second (inactive) marker should render.
    const line4 = styles.get(4) ?? '';
    ist(line4.includes('--indent-marker-active-bg-color'), false);
    ist(line4.includes('--indent-marker-bg-color'), true);
    ist(line4.includes('2.5ch/calc(2ch - 1px)'), true);
    ist(line4.includes('0.5ch'), false);

    // Line 5 ("      <leaf />") has level 3 and active 1 -> inactive markers for levels 2 and 3 only.
    const line5 = styles.get(5) ?? '';
    ist(line5.includes('--indent-marker-active-bg-color'), false);
    ist(line5.includes('2.5ch/calc(4ch - 1px)'), true);
    ist(line5.includes('0.5ch'), false);
  });

  it('omits the first indentation marker when inactive at level 1', () => {
    const styles = getLineMarkerStyles(xmlDoc, 1, {
      hideFirstIndent: true,
      highlightActiveBlock: false,
    });

    // Level-1 lines should not get a degenerate 0ch marker decoration.
    ist(styles.has(2), false);
    ist(styles.has(3), false);
    ist(styles.has(7), false);

    // Level-2 line should only render the second indent marker.
    const line4 = styles.get(4) ?? '';
    ist(line4.includes('2.5ch/calc(2ch - 1px)'), true);
    ist(line4.includes('0.5ch'), false);
  });

  it('still highlights active markers beyond the first indent when hideFirstIndent is true', () => {
    // Cursor on line 3 ("  <parent>", level 1) activates the level-2 block (lines 4..6, active = 2).
    const styles = getLineMarkerStyles(xmlDoc, 3, {
      hideFirstIndent: true,
      highlightActiveBlock: true,
      thickness: 1,
      activeThickness: 2,
    });

    // Level-1 lines -> no marker
    ist(styles.has(2), false);
    ist(styles.has(3), false);

    // Line 4 (level 2, active 2) -> active marker at offset 1 (2.5ch), none at 0.5ch
    const line4 = styles.get(4) ?? '';
    ist(line4.includes('--indent-marker-active-bg-color'), true);
    ist(line4.includes('2.5ch/calc(2ch - 1px)'), true);
    ist(line4.includes('0.5ch'), false);

    // Line 5 (level 3, active 2) -> active marker at offset 1 and inactive marker at offset 2
    const line5 = styles.get(5) ?? '';
    ist(line5.includes('--indent-marker-active-bg-color'), true);
    ist(line5.includes('2.5ch/calc(2ch - 1px)'), true);
    ist(line5.includes('4.5ch/calc(2ch - 1px)'), true);
    ist(line5.includes('0.5ch'), false);
  });

  it('keeps the first indentation marker when hideFirstIndent is false', () => {
    const styles = getLineMarkerStyles(xmlDoc, 1, {
      hideFirstIndent: false,
      highlightActiveBlock: true,
      thickness: 1,
      activeThickness: 2,
    });

    const line2 = styles.get(2) ?? '';
    ist(line2.includes('--indent-marker-active-bg-color'), true);
    ist(line2.includes('0.5ch/calc(2ch - 1px)'), true);

    const line4 = styles.get(4) ?? '';
    ist(line4.includes('--indent-marker-active-bg-color'), true);
    ist(line4.includes('0.5ch/calc(2ch - 1px)'), true);
    ist(line4.includes('2.5ch/calc(2ch - 1px)'), true);
  });
});
