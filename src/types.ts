// types.ts

export type RecordType = 'LDAP' | 'Локальная';

export interface LabelObject {
    text: string;
}

export interface Account {
    id: string; // Уникальный ID для ключей списка
    labels: LabelObject[]; // Требование: массив объектов { text: ... }
    type: RecordType;
    login: string;
    password: string | null;
}
