import SwiftUI

/// The agent's face wherever the app showed the advisor's picture small: the peach face in profile the black
/// field over the tabs has (`AppAgentIcon`, Figma `rN4tByoQwh7z7cbpkByZjC` node 51:5058), which the owner asked
/// for everywhere in her picture's place. It fills the frame it is given, as her picture did.
///
/// The onboardings are about meeting her and are built round her portrait, so they keep her picture: under
/// `\.advisorPictured` this draws the picture as it was (the first onboarding is not to change, and the second's
/// portrait has no agent drawing to take its place yet).
struct AgentFace: View {
    /// Her picture as it was here, an image set's name: what the onboardings still have
    let picture: String
    /// How much of the picture's drawing is the face itself: less than 1 where her round is drawn with a ring
    /// round it, so the agent's face is the size her round was
    var face: CGFloat = 1
    /// Her picture was cut to a round here
    var round = false

    @Environment(\.advisorPictured) private var pictured

    var body: some View {
        if pictured {
            if round {
                Image(picture).resizable().clipShape(Circle())
            } else {
                Image(picture).resizable()
            }
        } else {
            Image("AppAgentIcon")
                .resizable()
                .scaleEffect(face)
        }
    }
}

private struct AdvisorPicturedKey: EnvironmentKey {
    static let defaultValue = false
}

extension EnvironmentValues {
    /// The advisor is shown by her picture, as in the onboardings, where the app has the agent's face
    var advisorPictured: Bool {
        get { self[AdvisorPicturedKey.self] }
        set { self[AdvisorPicturedKey.self] = newValue }
    }
}
