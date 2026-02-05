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
      <div class="col-login">Логин <span class="required">*</span></div>
      <div class="col-password">Пароль <span class="required">*</span></div>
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
          <div class="input-wrapper">
            <input
                v-model="acc.login"
                type="text"
                placeholder="Введите логин"
                :class="{ 'error': acc.validation.login }"
                @blur="handleBlur(index, 'login')"
                maxlength="100"
            />
            <span v-if="acc.validation.login" class="error-msg">
              Поле обязательно
            </span>
          </div>
        </div>
        <!-- Пароль (только для Локальной) -->
        <div class="col-password">
          <div v-if="acc.type === 'Локальная'" class="password-wrapper">
            <input
                :type="acc.showPassword ? 'text' : 'password'"
                v-model="acc.password"
                placeholder="Введите пароль"
                :class="{ 'error': acc.validation.password }"
                @blur="handleBlur(index, 'password')"
                maxlength="100"
            />
            <button class="btn-eye" @click="acc.showPassword = !acc.showPassword">
              {{ acc.showPassword ? '🙈' : '👁️' }}
            </button>

            <span v-if="acc.validation.password" class="error-msg">
              Поле обязательно
            </span>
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


  // Если поле не валидно - мы НЕ сохраняем его в Store.
  // Пользователь видит ошибку, данные остаются только в локальном стейте (в инпуте),
  // но в "базу" (Pinia/LocalStorage) не попадают.
  if (!isValid) {
    return;
  }

  // Если все ок - сохраняем
  saveToStore(index);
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

.container {
  max-width: 1000px;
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
  color: var(--color-heading);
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
  background-color: var(--color-background-soft);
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
  line-height: 22px;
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
  opacity: 0.6;
  margin-bottom: 10px;
  font-size: 13px;
}

.account-row {
  margin-bottom: 10px;
}

input, select {
  width: 100%;
  height: 38px;
  padding: 6px 12px;
  background-color: var(--color-background);
  border: 1px solid var(--color-border);
  color: var(--color-text);
  border-radius: 6px;
  box-sizing: border-box;
  font-size: 14px;
  transition: border-color 0.2s;
}

select {
  appearance: none; /* Убираем стандартную стрелку браузера */
  -webkit-appearance: none;

  background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
  background-repeat: no-repeat;
  background-position: right 10px center;
  background-size: 16px;
  padding-right: 35px;
}


select:hover {
  background-image: url("data:image/svg+xml;charset=UTF-8,%3csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%23555' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3e%3cpolyline points='6 9 12 15 18 9'%3e%3c/polyline%3e%3c/svg%3e");
}
input:focus, select:focus {
  outline: none;
  border-color: hsla(160, 100%, 37%, 1); /* Зеленый цвет Vue для фокуса, можно заменить */
}

/* Красная обводка при ошибке */
input.error {
  border-color: #e04f44;
}

.password-wrapper {
  position: relative;
}

.btn-eye {
  position: absolute;
  top: 1px;
  right: 1px;
  width: 40px;
  height: 36px;

  display: flex;
  align-items: center;
  justify-content: center;

  background: none;
  border: none;
  cursor: pointer;
  color: var(--color-text);
  opacity: 0.5;
  border-radius: 0 6px 6px 0;
  z-index: 2;
}

/* Добавляем паддинг инпуту пароля, чтобы текст не наезжал на глаз */
.password-wrapper input {
  padding-right: 40px;
}

.btn-eye:hover {
  opacity: 1;
}

.btn-delete {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 18px;
  margin-top: 5px;
  color: var(--color-text);
  opacity: 0.5;
  transition: opacity 0.2s;
}

.btn-delete:hover {
  opacity: 1;
  color: #e04f44; /* Красный при наведении */
}

.required {
  color: #e04f44;
  margin-left: 4px;
}

/* Обертка для инпута, чтобы сообщение об ошибке лежало ровно под ним */
.input-wrapper, .password-wrapper {
  display: flex;
  flex-direction: column;
  position: relative;
}

/* Текст ошибки */
.error-msg {
  color: #e04f44;
  font-size: 11px;
  margin-top: 4px;
  margin-left: 2px;
  position: absolute; /* Чтобы не сдвигать верстку, текст повиснет "над" следующим элементом или фоном */
  top: 100%;
  left: 0;
  white-space: nowrap;
}

/* Изменим отступ снизу у строк, чтобы было место для сообщения об ошибке */
.account-row {
  margin-bottom: 25px; /* Увеличили с 10px до 25px */
}

/* --- АДАПТИВНОСТЬ --- */

@media (max-width: 768px) {
  /* Скрываем заголовки таблицы, они не нужны в карточном виде */
  .table-header {
    display: none;
  }

  /* Строка превращается в карточку */
  .account-row {
    display: flex; /* Или grid c 1 колонкой */
    flex-direction: column;
    gap: 15px;

    border: 1px solid var(--color-border);
    background-color: var(--color-background-soft);
    padding: 20px;
    border-radius: 12px;
    margin-bottom: 20px;
    position: relative;
  }


  .col-actions {
    position: absolute;
    top: 10px;
    right: 10px;
    margin: 0;
  }

  .btn-delete {
    font-size: 20px;
    padding: 10px; /* Увеличим область клика пальцем */
  }

  /* Добавляем подписи к полям, так как шапки нет */
  /* Используем ::before, чтобы не менять HTML */

  .col-labels::before { content: "Метки"; }
  .col-type::before { content: "Тип записи"; }
  .col-login::before { content: "Логин"; }
  .col-password::before { content: "Пароль"; }

  .col-labels::before,
  .col-type::before,
  .col-login::before,
  .col-password::before {
    display: block;
    font-size: 12px;
    color: var(--color-text);
    opacity: 0.7;
    margin-bottom: 4px;
    font-weight: 600;
  }


  .error-msg {
    position: relative;
    top: 0;
    margin-bottom: 5px;
  }

  .input-wrapper, .password-wrapper {
    margin-bottom: 0;
  }
}

</style>
