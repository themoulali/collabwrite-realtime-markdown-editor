import {
    StateEffect,
    StateField,
} from "@codemirror/state";

import {
    Decoration,
    EditorView,
    WidgetType,
} from "@codemirror/view";

export const setRemoteCursors = StateEffect.define();

class RemoteCursorWidget extends WidgetType {
    constructor(name, color) {
        super();
        this.name = name;
        this.color = color;
    }

    toDOM() {
        const container = document.createElement("span");
        container.className = "remote-cursor";
        container.style.borderLeft = `2px solid ${this.color}`;

        const label = document.createElement("span");
        label.className = "remote-cursor-label";
        label.textContent = this.name;
        label.style.backgroundColor = this.color;

        container.appendChild(label);

        return container;
    }

    eq(other) {
        return (
            other.name === this.name &&
            other.color === this.color
        );
    }
}

const cursorColors = [
    "#e11d48",
    "#2563eb",
    "#059669",
    "#9333ea",
    "#d97706",
];

export const remoteCursorField = StateField.define({
    create() {
        return Decoration.none;
    },

    update(decorations, transaction) {
        decorations = decorations.map(transaction.changes);

        for (const effect of transaction.effects) {
            if (effect.is(setRemoteCursors)) {
                const cursors = effect.value;

                const ranges = cursors
                    .filter((cursor) => {
                        return (
                            Number.isInteger(cursor.head) &&
                            cursor.head >= 0 &&
                            cursor.head <= transaction.state.doc.length
                        );
                    })
                    .map((cursor, index) => {
                        const color =
                            cursorColors[index % cursorColors.length];

                        return Decoration.widget({
                            widget: new RemoteCursorWidget(
                                cursor.name,
                                color
                            ),
                            side: 1,
                        }).range(cursor.head);
                    });

                decorations = Decoration.set(ranges);
            }
        }

        return decorations;
    },

    provide: (field) =>
        EditorView.decorations.from(field),
});