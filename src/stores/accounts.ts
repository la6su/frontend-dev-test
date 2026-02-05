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

    // Сохранение при изменениях
    watch(accounts, (state) => {
        localStorage.setItem('accounts', JSON.stringify(state));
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
