import { hubState } from '../state';

export function revalidatePath(_path?: string): void {
  hubState.refresh();
}
export const revalidateTag = revalidatePath;
