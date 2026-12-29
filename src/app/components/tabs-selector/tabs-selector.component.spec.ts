import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { getBrowserApi, getBrowserTabMock, getBrowserTabsMock } from '@mocks';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

import { TabsSelectorComponent } from './tabs-selector.component';

describe('TabsSelectorComponent', () => {
  let fixture: ComponentFixture<TabsSelectorComponent>;
  let dialog: HTMLElement;
  const close = vi.fn();
  const tabs = [
    { ...getBrowserTabMock(), active: true },
    ...getBrowserTabsMock()
      .slice(1)
      .map((tab) => ({ ...tab, groupId: 7 })),
  ];

  beforeEach(async () => {
    vi.stubGlobal('chrome', {
      ...getBrowserApi(),
      tabGroups: { get: async (id: number) => ({ id, color: 'blue' }) },
    });
    close.mockClear();
    TestBed.configureTestingModule({
      imports: [TabsSelectorComponent],
      providers: [
        { provide: MAT_DIALOG_DATA, useValue: tabs },
        { provide: MatDialogRef, useValue: { close } },
      ],
    });
    fixture = TestBed.createComponent(TabsSelectorComponent);
    dialog = fixture.nativeElement;
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  async function search(query: string) {
    const input = dialog.querySelector<HTMLInputElement>('[data-testid=tab-selector-search]');
    input.value = query;
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  const options = () => Array.from(dialog.querySelectorAll<HTMLElement>('mat-list-option'));
  const selectAll = () => dialog.querySelector<HTMLInputElement>('[data-testid=tab-selector-select-all] input');

  test('filters by title or URL and restores the list when cleared', async () => {
    await search('  DEVOPS  ');
    expect(options()).toHaveLength(1);
    expect(options()[0].textContent).toContain('GitLab');

    await search('github.com');
    expect(options()).toHaveLength(1);
    expect(options()[0].textContent).toContain('GitHub');

    await search('no matching tab');
    expect(options()).toHaveLength(0);
    expect(selectAll().disabled).toBe(true);

    await search('');
    expect(options()).toHaveLength(tabs.length);
  });

  test('keeps a filtered group visually complete and prevents Enter from saving', async () => {
    await search('gitlab');
    expect(options()[0].classList.contains('prefix-group')).toBe(true);
    expect(options()[0].classList.contains('suffix-group')).toBe(true);

    const enter = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
    dialog.querySelector('[data-testid=tab-selector-search]').dispatchEvent(enter);
    expect(enter.defaultPrevented).toBe(true);

    await search('git');
    expect(options()[0].classList.contains('suffix-group')).toBe(false);
    expect(options()[1].classList.contains('suffix-group')).toBe(true);
  });

  test('only changes matching selections and saves in the original tab order', async () => {
    await search('github.com');
    selectAll().click();
    await fixture.whenStable();
    expect(selectAll().checked).toBe(true);

    await search('gitlab');
    expect(selectAll().checked).toBe(false);
    options()[0].click();
    await fixture.whenStable();
    expect(selectAll().checked).toBe(true);
    selectAll().click();
    await fixture.whenStable();

    await search('');
    expect(selectAll().indeterminate).toBe(true);
    dialog.querySelector<HTMLButtonElement>('[data-testid=tab-selector-submit]').click();
    expect(close).toHaveBeenCalledWith([tabs[0], tabs[2]]);
  });
});
