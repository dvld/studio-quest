import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TableModule } from 'primeng/table';

interface Row {
  readonly name: string;
  readonly score: number;
}

/** 23 synthetic rows, so five pages of five rows. */
const ROWS: readonly Row[] = Array.from({ length: 23 }, (_, index) => ({
  name: `Row ${String(index + 1).padStart(2, '0')}`,
  score: (index * 7) % 23,
}));

/** R-04: table sorting and pagination. */
@Component({
  selector: 'app-validation-data',
  imports: [TableModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1 class="mb-4 text-2xl font-semibold">Data</h1>
    <p-table [value]="rows" [paginator]="true" [rows]="5" aria-label="Scores">
      <ng-template #header>
        <tr>
          <th pSortableColumn="name" scope="col">Name <p-sort-icon field="name" /></th>
          <th pSortableColumn="score" scope="col">Score <p-sort-icon field="score" /></th>
        </tr>
      </ng-template>
      <ng-template #body let-row>
        <tr>
          <td>{{ row.name }}</td>
          <td>{{ row.score }}</td>
        </tr>
      </ng-template>
    </p-table>
  `,
})
export class Data {
  protected readonly rows = [...ROWS];
}
