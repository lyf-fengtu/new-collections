import { NgClass } from '@angular/common';
import { Component, computed, inject, signal, OnInit, ViewEncapsulation } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatListModule, MatSelectionListChange } from '@angular/material/list';

import { FaviconPipe } from '../../pipes/favicon.pipe';
import { HostnamePipe } from '../../pipes/hostname.pipe';
import { TranslatePipe } from '../../pipes/translate.pipe';
import type { Tabs } from '../../utils/models';
import { ChipComponent } from '../chip/chip.component';

/**
 * Map tab ID to aux group classes
 */
type GroupClasses = Map<number, string[]>;

/**
 * @description
 *
 * Dialog for selecting specified tabs.
 */
@Component({
  selector: 'nc-tabs-selector',
  templateUrl: './tabs-selector.component.html',
  styleUrl: './tabs-selector.component.scss',
  encapsulation: ViewEncapsulation.None,
  imports: [
    ChipComponent,
    FaviconPipe,
    HostnamePipe,
    MatButtonModule,
    MatCheckboxModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatListModule,
    NgClass,
    TranslatePipe,
  ],
})
export class TabsSelectorComponent implements OnInit {
  readonly #dialogRef = inject<MatDialogRef<TabsSelectorComponent, Tabs>>(MatDialogRef);
  readonly #tabs = inject<Tabs>(MAT_DIALOG_DATA);
  readonly #groupColors = signal(new Map<number, string>());

  readonly query = signal('');
  readonly visibleTabs = computed(() => {
    const query = this.query().trim().toLowerCase();
    if (!query) return this.#tabs;

    return this.#tabs.filter(
      (tab) => tab.title?.toLowerCase().includes(query) || tab.url?.toLowerCase().includes(query)
    );
  });

  // A filtered-out option leaves the selection list, but its tab stays selected.
  readonly selected = signal(new Set(this.#tabs.filter((tab) => tab.active)));
  readonly selectedCount = computed(() => this.visibleTabs().filter((tab) => this.selected().has(tab)).length);
  readonly allSelected = computed(() => this.selectedCount() > 0 && this.selectedCount() === this.visibleTabs().length);

  readonly groupClasses = computed<GroupClasses>(() => {
    const tabs = this.visibleTabs();
    const classes: GroupClasses = new Map();
    for (const [i, tab] of tabs.entries()) {
      const color = this.#groupColors().get(tab.groupId);
      if (!color) continue;

      const names = ['tab-group', `group-color-${color}`];
      if (tabs[i - 1]?.groupId !== tab.groupId) names.push('prefix-group');
      if (tabs[i + 1]?.groupId !== tab.groupId) names.push('suffix-group');
      classes.set(tab.id, names);
    }
    return classes;
  });

  async ngOnInit() {
    const colors = new Map<number, string>();
    for (const tab of this.#tabs) {
      if (tab.groupId < 0 || colors.has(tab.groupId)) continue;

      const group = await chrome.tabGroups.get(tab.groupId);
      if (group) colors.set(group.id, group.color);
    }
    this.#groupColors.set(colors);
  }

  selectionChanged({ options }: MatSelectionListChange) {
    const selected = new Set(this.selected());
    for (const option of options) {
      if (option.selected) selected.add(option.value);
      else selected.delete(option.value);
    }
    this.selected.set(selected);
  }

  selectAll(checked: boolean) {
    const selected = new Set(this.selected());
    for (const tab of this.visibleTabs()) {
      if (checked) selected.add(tab);
      else selected.delete(tab);
    }
    this.selected.set(selected);
  }

  save(event: Event) {
    event.preventDefault();
    this.#dialogRef.close(this.#tabs.filter((tab) => this.selected().has(tab)));
  }
}
