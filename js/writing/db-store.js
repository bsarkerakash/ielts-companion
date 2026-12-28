// The app's real database bound to the Writing store (kept apart so store.js stays testable in Node).
import * as DB from '../db.js';
import {createStore} from './store.js';
export const writingStore=createStore(DB);
