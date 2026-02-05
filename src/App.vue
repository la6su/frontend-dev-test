<template>
  <div class="container">
    <header class="header">
      <h1>Учетные записи</h1>
      <button class="btn-add" @click="store.addAccount">+</button>
    </header>

    <div class="info-box">
      <span class="icon">?</span>
      Для указания нескольких меток для одной пары логин/пароль используйте разделитель ;
    </div>

    <div class="table-header">
      <div class="col-labels">Метки</div>
      <div class="col-type">Тип записи</div>
      <div class="col-login">Логин</div>
      <div class="col-password">Пароль</div>
      <div class="col-actions"></div>
    </div>

    <div class="account-list">
      <div
          v-for="(acc, index) in localAccounts"
          :key="acc.id"
          class="account-row"
      >
        <!-- Поле Метки -->
        <div class="col-labels">
          <input
              v-model="acc.labelsString"
              type="text"
              placeholder="XXX; YYY"
              :class="{ 'error': acc.validation.labels }"
              @blur="handleBlur(index, 'labels')"
              maxlength="50"
          />
        </div>

        <!-- Тип записи -->
        <div class="col-type">
          <select
              v-model="acc.type"
              @change="handleTypeChange(index)"
          >
            <option value="Локальная">Локальная</option>
            <option value="LDAP">LDAP</option>
          </select>
        </div>

        <!-- Логин -->
        <div class="col-login">
          <input
              v-model="acc.login"
              type="text"
              placeholder="Значение"
              :class="{ 'error': acc.validation.login }"
              @blur="handleBlur(index, 'login')"
              maxlength="100"
          />
        </div>

        <!-- Пароль (только для Локальной) -->
        <div class="col-password">
          <div v-if="acc.type === 'Локальная'" class="password-wrapper">
            <input
                :type="acc.showPassword ? 'text' : 'password'"
                v-model="acc.password"
                placeholder="••••••"
                :class="{ 'error': acc.validation.password }"
                @blur="handleBlur(index, 'password')"
                maxlength="100"
            />
            <button class="btn-eye" @click="acc.showPassword = !acc.showPassword">
              {{ acc.showPassword ? '🙈' : '👁️' }}
            </button>
          </div>
        </div>

        <!-- Кнопка удаления -->
        <div class="col-actions">
          <button class="btn-delete" @click="store.removeAccount(acc.id)">
            🗑️
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { useAccountsStore } from './stores/accounts';
import type { Account } from './types';

const store = useAccountsStore();

// Локальное представление данных для формы

interface LocalAccount extends Omit<Account, 'labels' | 'password'> {
  labelsString: string;
  password: string; // всегда строка в инпуте, даже если null в сторе
  showPassword: boolean;
  validation: {
    labels: boolean;
    login: boolean;
    password: boolean;
  };
}

const localAccounts = ref<LocalAccount[]>([]);

// Функция синхронизации Store -> Local State
const syncFromStore = () => {
  localAccounts.value = store.accounts.map(acc => ({
    ...acc,
    // Преобразуем массив объектов обратно в строку для инпута
    labelsString: acc.labels.map(l => l.text).join('; '),
    password: acc.password || '',
    showPassword: false,
    validation: {
      labels: false,
      login: false,
      password: false
    }
  }));
};

// Инициализация
onMounted(() => {
  store.init();
});

// Следим за изменениями в сторе

watch(() => store.accounts, (newVal) => {
  if (newVal.length !== localAccounts.value.length) {
    syncFromStore();
  }
}, { deep: true });


// Валидация
const validateField = (acc: LocalAccount, field: 'labels' | 'login' | 'password'): boolean => {
  let isValid = true;

  if (field === 'login') {
    isValid = acc.login.trim().length > 0 && acc.login.length <= 100;
    acc.validation.login = !isValid;
  }

  if (field === 'password' && acc.type === 'Локальная') {
    isValid = acc.password.trim().length > 0 && acc.password.length <= 100;
    acc.validation.password = !isValid;
  }

  // Метки необязательны, но проверим макс длину строки, если нужно
  if (field === 'labels') {
    isValid = acc.labelsString.length <= 50;
    acc.validation.labels = !isValid;
  }

  return isValid;
};

// сохранение и валидация
const handleBlur = (index: number, field: 'labels' | 'login' | 'password') => {
  const acc = localAccounts.value[index];
  const isValid = validateField(acc, field);

  if (isValid) {
    saveToStore(index);
  }
};

// Обработчик смены типа записи
const handleTypeChange = (index: number) => {
  const acc = localAccounts.value[index];
  if (acc.type === 'LDAP') {
    acc.password = ''; // Очищаем поле UI
    acc.validation.password = false; // Сбрасываем ошибку
  }
  saveToStore(index);
};

// Логика сохранения в Pinia
const saveToStore = (index: number) => {
  const localAcc = localAccounts.value[index];

  // Преобразование строки меток в массив объектов: "a; b" -> [{text: "a"}, {text: "b"}]

  const labelsArray = localAcc.labelsString
      .split(';')
      .map(s => s.trim())
      .filter(s => s.length > 0)
      .map(text => ({ text }));

  const accountToSave: Account = {
    id: localAcc.id,
    labels: labelsArray,
    type: localAcc.type,
    login: localAcc.login,
    // Если LDAP, пароль null. Если Локальная - берем введенное значение.
    password: localAcc.type === 'LDAP' ? null : localAcc.password
  };

  store.updateAccount(accountToSave);
};
</script>

<style scoped>
/* Убираем font-family, так как он теперь наследуется из body в base.css */
.container {
  max-width: 1000px; /* Немного шире для удобства */
  margin: 0 auto;
  padding: 40px 20px;
}

.header {
  display: flex;
  align-items: center;
  gap: 15px;
  margin-bottom: 30px;
}

.header h1 {
  font-weight: 600;
  font-size: 24px;
  color: var(--color-heading); /* Используем переменную темы */
}

.btn-add {
  width: 32px;
  height: 32px;
  font-size: 20px;
  cursor: pointer;
  background-color: var(--color-background);
  border: 1px solid var(--color-border);
  color: var(--color-text);
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s;
}

.btn-add:hover {
  border-color: var(--color-border-hover);
  background-color: var(--color-background-soft);
}

.info-box {
  background-color: var(--color-background-soft); /* Адаптивный фон */
  color: var(--color-text);
  padding: 15px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 30px;
  font-size: 14px;
}

.info-box .icon {
  font-weight: bold;
  border: 1px solid var(--color-border);
  color: var(--color-text);
  border-radius: 50%;
  width: 24px;
  height: 24px;
  text-align: center;
  line-height: 22px; /* Выравнивание по центру */
  flex-shrink: 0;
}

.table-header, .account-row {
  display: grid;
  grid-template-columns: 2fr 1.5fr 2fr 2fr 40px;
  gap: 15px;
  align-items: start;
}

.table-header {
  color: var(--color-text);
  opacity: 0.6; /* Делаем текст заголовков чуть тусклее */
  margin-bottom: 10px;
  font-size: 13px;
}

.account-row {
  margin-bottom: 10px;
}

input, select {
  width: 100%;
  padding: 8px 12px;
  background-color: var(--color-background);
  border: 1px solid var(--color-border);
  color: var(--color-text);
  border-radius: 6px; /* Чуть больше скругление */
  box-sizing: border-box;
  font-size: 14px;
  transition: border-color 0.2s;
}

input:focus, select:focus {
  outline: none;
  border-color: hsla(160, 100%, 37%, 1); /* Зеленый цвет Vue для фокуса, можно заменить */
}

/* Красная обводка при ошибке */
input.error {
  border-color: #e04f44; /* Яркий красный для ошибок */
}

.password-wrapper {
  position: relative;
}

.btn-eye {
  position: absolute;
  right: 8px;
  top: 50%;
  transform: translateY(-50%);
  background: none;
  border: none;
  cursor: pointer;
  color: var(--color-text);
  opacity: 0.5;
  padding: 0;
  display: flex;
}

.btn-eye:hover {
  opacity: 1;
}

.btn-delete {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 18px;
  margin-top: 6px;
  color: var(--color-text);
  opacity: 0.5;
  transition: opacity 0.2s;
}

.btn-delete:hover {
  opacity: 1;
  color: #e04f44; /* Красный при наведении */
}
</style>
