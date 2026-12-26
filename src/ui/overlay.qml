// The overlay on Linux, started by src/niri.js. Looks like overlay.html.
import QtQuick
import Quickshell
import Quickshell.Wayland

PanelWindow {
    id: win
    readonly property bool centered: Quickshell.env("NUDGE_PLACEMENT") === "center"

    screen: Quickshell.screens.find(s => s.name === Quickshell.env("NUDGE_SCREEN")) ?? Quickshell.screens[0]
    implicitWidth: 460
    implicitHeight: Math.max(130, text.implicitHeight + 52)
    color: "transparent"

    // Bottom of the right half. Without anchors it is centered.
    anchors { bottom: !centered; right: !centered }
    margins { bottom: 48; right: Math.max(0, screen.width / 4 - width / 2) }

    WlrLayershell.layer: WlrLayer.Overlay // above fullscreen windows
    WlrLayershell.keyboardFocus: WlrKeyboardFocus.None
    WlrLayershell.namespace: "disappointed-overlay"
    exclusiveZone: 0

    Rectangle {
        id: card
        anchors { fill: parent; margins: 8 }
        color: "#f0141418"
        border.color: "#14ffffff"
        radius: 14
        opacity: 0
        transform: Translate { id: shift; y: 6 }

        ParallelAnimation {
            running: true
            NumberAnimation { target: card; property: "opacity"; to: 1; duration: 450; easing.type: Easing.OutQuad }
            NumberAnimation { target: shift; property: "y"; to: 0; duration: 450; easing.type: Easing.OutQuad }
        }

        Column {
            id: text
            anchors { left: parent.left; right: parent.right; margins: 24; verticalCenter: parent.verticalCenter }
            spacing: 10
            Text {
                width: parent.width
                text: Quickshell.env("NUDGE_QUOTE")
                textFormat: Text.PlainText
                wrapMode: Text.Wrap
                color: "#f2f2f2"
                font { family: "sans-serif"; pixelSize: 18 }
                lineHeight: 1.15
            }
            Text {
                text: Quickshell.env("NUDGE_HINT")
                textFormat: Text.PlainText
                color: "#73ffffff"
                font { family: "sans-serif"; pixelSize: 11 }
            }
        }
    }

    MouseArea {
        anchors.fill: parent
        cursorShape: Qt.PointingHandCursor
        onClicked: Qt.quit()
    }

    Timer {
        running: true
        interval: Number(Quickshell.env("NUDGE_SECONDS")) * 1000
        onTriggered: Qt.quit()
    }
}
