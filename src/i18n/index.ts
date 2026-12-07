export { tr } from './tr';
export type { Translations } from './tr';

/** Single locale for now; re-exported under a neutral name so screens
 *  read `t.common.save` and never import the Turkish file by name. */
export { tr as t } from './tr';
