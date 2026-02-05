// stores/accounts.ts
import { defineStore } from 'pinia';
import { ref, watch } from 'vue';
import type { Account } from '@/types';

export const useAccountsStore = defineStore('accounts', () => {
    const accounts = ref<Account[]>([]);

    // Инициализация из LocalStorage
    const init = () => {
        const saved = localStorage.getItem('accounts');
        if (saved) {
            accounts.value = JSON.parse(saved);
        }
    };

    // Сохранение при изменениях (с фильтрацией пустых)
    watch(accounts, (state) => {
        // Фильтруем записи перед сохранением в LocalStorage
        const validAccountsToSave = state.filter(acc => {
            // 1. Логин обязателен
            const hasLogin = acc.login.trim().length > 0;

            // 2. Если тип "Локальная", пароль обязателен
            // (для LDAP пароль не нужен)
            const isLocalAuth = acc.type === 'Локальная';
            const hasPassword = acc.password && acc.password.trim().length > 0;

            if (isLocalAuth) {
                return hasLogin && hasPassword;
            }

            // Для LDAP достаточно логина
            return hasLogin;
        });

        localStorage.setItem('accounts', JSON.stringify(validAccountsToSave));
    }, { deep: true });

    const addAccount = () => {
        accounts.value.push({
            id: crypto.randomUUID(), // Генерируем уникальный ID
            labels: [],
            type: 'Локальная',
            login: '',
            password: ''
        });
    };

    const removeAccount = (id: string) => {
        accounts.value = accounts.value.filter(acc => acc.id !== id);
    };

    // Обновление всей записи
    const updateAccount = (account: Account) => {
        const index = accounts.value.findIndex(a => a.id === account.id);
        if (index !== -1) {
            accounts.value[index] = account;
        }
    };

    return {
        accounts,
        init,
        addAccount,
        removeAccount,
        updateAccount
    };
});
