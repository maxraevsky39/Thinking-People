import { registerComponent } from "@plasmicapp/react-web/lib/host";
import { CookiePopup, type CookiePopupProps } from "./CookiePopup";
import { CookieAnalyticsToggle } from "./CookieConsent";

let registered = false;

export function registerCookiePopup() {
  if (registered) return;
  registered = true;

  registerComponent(CookiePopup, {
    name: "CookiePopup",
    displayName: "Cookie / delayed popup",
    importPath: "./components/CookiePopup",
    importName: "CookiePopup",
    providesData: true,
    defaultStyles: {
      width: "100%",
    },
    props: {
      mode: {
        type: "choice", options: [{label: "Обычный попап", value: "popup"}, {label: "Согласие на cookie", value: "consent"}],
        defaultValue: "popup", displayName: "Режим",
        description: "В режиме согласия используйте на кнопках data-cookie-action: accept, reject, settings, save, close. Старые cookie не разрешают аналитику.",
      },
      settings: { type: "slot", displayName: "Экран настроек cookie", hidden: (props: CookiePopupProps) => props.mode !== "consent" },
      previewScreen: { type: "choice", options: ["banner", "settings"], defaultValue: "banner", displayName: "Экран на холсте", hidden: (props: CookiePopupProps) => props.mode !== "consent" },
      children: {
        type: "slot",
        displayName: "Содержимое",
        defaultValue: {
          type: "vbox",
          styles: {
            width: "100%",
            padding: "20px",
            background: "#ffffff",
            borderRadius: "12px",
          },
          children: [
            {
              type: "text",
              value: "Мы используем cookie",
            },
          ],
        },
      },
      cookieName: {
        hidden: (props: CookiePopupProps) => props.mode === "consent",
        type: "string",
        displayName: "Название cookie",
        defaultValue: "cookieSoglasie",
        description:
          "Если cookie с этим именем имеет значение true, компонент не показывается.",
      },
      isOpen: {
        type: "boolean",
        displayName: "Открыт",
        defaultValue: true,
        description:
          "Управляемое состояние. Его можно изменить действием другой кнопки в Plasmic.",
      },
      onOpenChange: {
        type: "eventHandler",
        displayName: "Изменение состояния",
        argTypes: [{ name: "isOpen", type: "boolean" }],
        advanced: true,
      },
      delaySeconds: {
        hidden: (props: CookiePopupProps) => props.mode === "consent",
        type: "number",
        displayName: "Задержка, секунд",
        defaultValue: 0,
        min: 0,
        step: 0.1,
        description:
          "Время после гидратации страницы, через которое компонент появится.",
      },
      animationClassName: {
        type: "string",
        displayName: "CSS-класс появления",
        defaultValue: "",
        description:
          "Класс добавляется при монтировании компонента. Укажите без точки и задайте animation/@keyframes в CSS.",
      },
      showInEditor: {
        type: "boolean",
        displayName: "Показывать в редакторе",
        defaultValue: true,
        description:
          "Игнорирует cookie, задержку и состояние только внутри редактора Plasmic.",
        advanced: true,
      },
      onVisibilityChange: {
        type: "eventHandler",
        displayName: "Изменение видимости",
        argTypes: [{ name: "isVisible", type: "boolean" }],
        advanced: true,
      },
    },
    states: {
      isOpen: {
        type: "writable",
        variableType: "boolean",
        valueProp: "isOpen",
        onChangeProp: "onOpenChange",
      },
    },
  });
  registerComponent(CookieAnalyticsToggle, {
    name: "CookieAnalyticsToggle", displayName: "Cookie: переключатель аналитики",
    importPath: "./components/CookieConsent", importName: "CookieAnalyticsToggle",
    props: { label: { type: "string", defaultValue: "Google Analytics", displayName: "Подпись" } },
  });
}
